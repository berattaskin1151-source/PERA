import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ThinkingLevel, Type, type Content } from "@google/genai";
import {
  buildPeraSystemInstruction,
  getCoreClient,
  isQuotaInCooldown,
  markQuotaCooldown,
  PERA_MODELS,
  type MemoryItemPayload,
  type UserProfilePayload,
} from "./server/peraCore";
import { extractCandidateMemories } from "./server/peraMemory";
import {
  formatGeminiError,
  isDailyQuotaError,
  isTransientOrQuotaError,
  safeHostname,
} from "./server/peraSecurity";
import {
  analyzeFilesAndVision,
  buildPartsFromMessage,
  type AttachmentPayload,
} from "./server/peraVision";
import { synthesizeSpeech, transcribeAudioInput } from "./server/peraVoice";
import {
  analyzeDecisionOrIdea,
  analyzeWebsiteRisk,
  parseWebCommand,
  runWebSearchForChat,
  shouldRunLiveWebSearch,
  type WebSearchOutcome,
} from "./server/peraWeb";
import {
  consumePeraPhotoQuota,
  consumeUserPhotoQuota,
  getPhotoQuotaStatus,
  parseImageIntent,
  searchWebPhotos,
} from "./server/peraImage";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ChatMessagePayload {
  role: "user" | "model";
  text: string;
  attachments?: AttachmentPayload[];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "35mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "pera-ai" });
  });

  app.get("/api/pera/quota", (_req, res) => {
    res.json(getPhotoQuotaStatus());
  });

  // PERA CORE + WEB + VISION + IMAGE + MEMORY Streaming Chat
  app.post("/api/pera/chat", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const {
        messages = [],
        webSearch = true,
        speedMode = "instant",
        userProfile,
        memories = [],
        clientPhotoQuota,
      } = req.body as {
        messages: ChatMessagePayload[];
        webSearch?: boolean;
        speedMode?: "instant" | "deep";
        userProfile?: UserProfilePayload;
        memories?: MemoryItemPayload[];
        clientPhotoQuota?: { userSentToday?: number; peraSentToday?: number };
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        sendEvent({ type: "error", message: "Mesaj içeriği boş olamaz." });
        res.end();
        return;
      }

      getPhotoQuotaStatus(
        clientPhotoQuota?.userSentToday,
        clientPhotoQuota?.peraSentToday
      );

      const ai = getCoreClient();
      const latestUserMessage = messages[messages.length - 1];
      const latestUserText = latestUserMessage?.text ?? "";
      const command = parseWebCommand(latestUserText);

      // 0) Enforce user daily max 10 incoming photos limit
      let sanitizedMessages = messages;
      let mediaSummaryNotice = "";
      const latestImageCount = (latestUserMessage?.attachments ?? []).filter((a) =>
        a.mimeType?.startsWith("image/")
      ).length;
      const imageIntent = parseImageIntent(latestUserText, {
        hasUserImageAttachment: latestImageCount > 0,
      });

      if (latestImageCount > 0) {
        const userQuota = consumeUserPhotoQuota(latestImageCount);
        sendEvent({ type: "quota", ...userQuota.status });
        if (!userQuota.allowed) {
          sanitizedMessages = messages.map((m, idx) =>
            idx === messages.length - 1
              ? {
                  ...m,
                  attachments: (m.attachments ?? []).filter(
                    (a) => !a.mimeType?.startsWith("image/")
                  ),
                }
              : m
          );
          mediaSummaryNotice =
            "KOTA BİLGİSİ: Kullanıcı günlük maksimum 10 fotoğraf gönderme sınırını aştığı için bu mesajdaki yeni fotoğraflar işlenmedi. Kullanıcıya günlük 10 fotoğraf sınırına ulaşıldığını nazikçe belirt.";
        }
      }

      // 1) Resolve effective Web state based on explicit user commands
      let effectiveWebEnabled = Boolean(webSearch);
      let webCommandNotice = "";

      if (command.action === "enable_only" || command.action === "enable_and_search") {
        effectiveWebEnabled = true;
        sendEvent({ type: "webState", enabled: true });
        if (command.action === "enable_only") {
          webCommandNotice =
            "KULLANICI KOMUTU: Kullanıcı 'Web'i aç' komutu verdi. Web erişimi şu anda etkinleştirildi. Kullanıcıya Web Erişiminin açıldığını doğal ve kısa biçimde bildir ve neyi araştırmanı istediğini sor ya da sohbete devam et.";
        }
      } else if (command.action === "disable_only") {
        effectiveWebEnabled = false;
        sendEvent({ type: "webState", enabled: false });
        webCommandNotice =
          "KULLANICI KOMUTU: Kullanıcı 'Web'i kapat' komutu verdi. Web erişimi kapatıldı. Normal sohbetin bundan etkilenmeyeceğini belirtip akıcı şekilde sohbete devam et.";
      } else if (command.action === "search") {
        effectiveWebEnabled = true;
        sendEvent({ type: "webState", enabled: true });
      } else if (
        imageIntent.type === "web_photo" &&
        /(?:web['’`]?(?:ten|den|de|üzerinden)|internet(?:ten|te|üzerinden)|google['’`]?(?:dan|den|da|de)?|googled[ae]n)/i.test(
          latestUserText
        )
      ) {
        effectiveWebEnabled = true;
        sendEvent({ type: "webState", enabled: true });
      }

      // 2) Handle Free Web Image Search (AI image generation is disabled for now)
      let deliveredImagesCount = 0;
      if (imageIntent.type === "generate_disabled") {
        mediaSummaryNotice = [
          mediaSummaryNotice,
          `YAPAY ZEKÂ GÖRSEL ÜRETİMİ KAPALI: Kullanıcı yapay zekâyla görsel üretme/çizme istedi ("${latestUserText}"), ancak yapay zekâ görsel üretimi şimdilik devre dışıdır. Kullanıcıya yapay zekâyla görsel üretiminin şu an aktif olmadığını nazikçe belirt ve bunun yerine web'den gerçek fotoğraflar arayabileceğini (ör. "web'den ... fotoğrafı ara") öner; sohbete normal devam et.`,
        ]
          .filter(Boolean)
          .join("\n");
      } else if (imageIntent.type === "web_photo") {
        const currentQuota = getPhotoQuotaStatus();
        if (currentQuota.peraRemaining <= 0) {
          sendEvent({ type: "quota", ...currentQuota });
          mediaSummaryNotice = [
            mediaSummaryNotice,
            `GÖRSEL KOTA DOLDU: PERA bugün maksimum ${currentQuota.peraDailyLimit} görsel paylaşma limitine ulaştı. Kullanıcıya bugün başka görsel atamayacağını ama metin sohbetine devam edebileceğini söyle.`,
          ]
            .filter(Boolean)
            .join("\n");
        } else if (!effectiveWebEnabled) {
          mediaSummaryNotice = [
            mediaSummaryNotice,
            "WEB KAPALI: Kullanıcı web'den görsel istedi ancak web erişimi şu an kapalı. Web erişimini açmasını iste ve normal sohbete devam et.",
          ]
            .filter(Boolean)
            .join("\n");
        } else {
          sendEvent({ type: "imageSearching", query: imageIntent.topic });
          try {
            const targetCount = Math.min(
              imageIntent.requestedCount,
              currentQuota.peraRemaining
            );
            const webPhotos = await searchWebPhotos({
              topic: imageIntent.topic,
              limit: targetCount,
            });
            if (webPhotos.length > 0) {
              deliveredImagesCount = webPhotos.length;
              const used = consumePeraPhotoQuota(webPhotos.length);
              sendEvent({ type: "images", images: webPhotos });
              sendEvent({ type: "quota", ...used.status });
              mediaSummaryNotice = [
                mediaSummaryNotice,
                `GOOGLE VE WEB GÖRSELLERİ BULUNDU (${webPhotos.length} adet, bugünkü kota ${used.status.peraSentToday}/${used.status.peraDailyLimit}): ${webPhotos
                  .map((p) => `${p.title} (Kaynak: ${p.sourceUrl || p.url})`)
                  .join(" | ")}. Bu görseller sohbet ekranında kaynak bağlantılarıyla birlikte gösteriliyor; kullanıcıya kısaca ve doğal biçimde özetle.`,
              ]
                .filter(Boolean)
                .join("\n");
            } else {
              mediaSummaryNotice = [
                mediaSummaryNotice,
                "WEB GÖRSELİ BULUNAMADI: Ücretsiz web görsel aramasında uygun görsel bulunamadı. Kullanıcıya dürüstçe belirt ve normal sohbeti sürdür.",
              ]
                .filter(Boolean)
                .join("\n");
            }
          } catch (err) {
            const msg = formatGeminiError(err).message;
            mediaSummaryNotice = [
              mediaSummaryNotice,
              `WEB GÖRSEL ARAMA HATASI: ${msg}. Hatanın sohbeti kesmesine izin vermeden kullanıcıya yardımcı olmaya devam et.`,
            ]
              .filter(Boolean)
              .join("\n");
          } finally {
            sendEvent({ type: "imageSearchingDone" });
          }
        }
      }

      // 3) Run decoupled Web Search if needed — NEVER crashes or stops chat on failure
      let webOutcome: WebSearchOutcome = {
        attempted: false,
        ok: false,
        provider: "none",
        summary: "",
        sources: [],
        queries: [],
      };

      const needsSearch =
        imageIntent.type === "none" &&
        shouldRunLiveWebSearch({
          text: latestUserText,
          command,
          webEnabled: effectiveWebEnabled,
        });

      if (needsSearch) {
        const effectiveQuery =
          command.action === "enable_and_search" || command.action === "search"
            ? command.query
            : latestUserText;

        webOutcome = await runWebSearchForChat({
          query: effectiveQuery,
          urls: command.urls,
        });

        if (webOutcome.ok) {
          if (webOutcome.sources.length > 0 || webOutcome.queries.length > 0) {
            sendEvent({
              type: "grounding",
              sources: webOutcome.sources,
              queries: webOutcome.queries,
            });
          }
        }
      }

      // 4) Build conversation contents and stream PERA's normal chat reply
      const contents: Content[] = sanitizedMessages.map((msg) => ({
        role: msg.role,
        parts: buildPartsFromMessage(msg.text, msg.attachments),
      }));

      const systemInstruction = buildPeraSystemInstruction({
        profile: userProfile,
        memories,
        webEnabled: effectiveWebEnabled,
        webSearchContext: webOutcome.ok ? webOutcome.summary : undefined,
        webSearchFailureReason:
          webOutcome.attempted && !webOutcome.ok
            ? webOutcome.errorReason
            : undefined,
        webCommandNotice,
        mediaSummaryNotice,
        latestUserText,
      });

      const thinkingLevel =
        speedMode === "deep" ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

      const streamCandidates: Array<{
        model: string;
        includeThinking: boolean;
      }> = isQuotaInCooldown(PERA_MODELS.core)
        ? [{ model: PERA_MODELS.fallback, includeThinking: false }]
        : [
            { model: PERA_MODELS.core, includeThinking: true },
            { model: PERA_MODELS.fallback, includeThinking: false },
          ];

      let deliveredAnyChunk = false;
      let lastStreamError: unknown = null;

      for (let idx = 0; idx < streamCandidates.length; idx++) {
        const candidateModel = streamCandidates[idx];
        let emittedInThisAttempt = false;
        let transientRetries = 0;

        while (true) {
          try {
            const stream = await ai.models.generateContentStream({
              model: candidateModel.model,
              contents,
              config: {
                systemInstruction,
                maxOutputTokens:
                  candidateModel.model === PERA_MODELS.core ? 32768 : 16384,
                ...(candidateModel.includeThinking
                  ? {
                      thinkingConfig: {
                        thinkingLevel,
                        includeThoughts: true,
                      },
                    }
                  : {}),
              },
            });

            for await (const chunk of stream) {
              const candidate = chunk.candidates?.[0];
              const parts = candidate?.content?.parts ?? [];

              if (parts.length > 0) {
                for (const part of parts) {
                  if (!part.text) continue;
                  emittedInThisAttempt = true;
                  deliveredAnyChunk = true;
                  if (part.thought) {
                    sendEvent({ type: "thought", text: part.text });
                  } else {
                    sendEvent({ type: "chunk", text: part.text });
                  }
                }
              } else if (chunk.text) {
                emittedInThisAttempt = true;
                deliveredAnyChunk = true;
                sendEvent({ type: "chunk", text: chunk.text });
              }

              const grounding = candidate?.groundingMetadata;
              if (grounding?.groundingChunks?.length) {
                const extraSources = grounding.groundingChunks
                  .filter((gc) => gc.web?.uri)
                  .map((gc) => ({
                    uri: gc.web!.uri!,
                    title: gc.web!.title || safeHostname(gc.web!.uri!),
                  }));
                if (extraSources.length > 0) {
                  sendEvent({
                    type: "grounding",
                    sources: extraSources.slice(0, 8),
                    queries: (grounding.webSearchQueries ?? []).slice(0, 4),
                  });
                }
              }
            }

            break;
          } catch (err) {
            lastStreamError = err;
            const rawErr = err instanceof Error ? err.message : String(err);

            if (rawErr.includes("429") || rawErr.includes("RESOURCE_EXHAUSTED")) {
              markQuotaCooldown(candidateModel.model, err);
            }

            if (emittedInThisAttempt || !isTransientOrQuotaError(err)) {
              break;
            }

            // Retry same model up to 2 times for transient 503 spikes, never for daily 429 quota limits
            if (
              transientRetries < 2 &&
              !isDailyQuotaError(err) &&
              (rawErr.includes("503") || rawErr.includes("UNAVAILABLE"))
            ) {
              transientRetries += 1;
              await new Promise((r) => setTimeout(r, 450 * transientRetries));
              continue;
            }

            break;
          }
        }

        if (deliveredAnyChunk) {
          break;
        }
      }

      if (!deliveredAnyChunk && deliveredImagesCount > 0) {
        sendEvent({
          type: "chunk",
          text: `"${imageIntent.topic}" için Google ve web kaynaklarından ${deliveredImagesCount} görsel bulup yukarıya ekledim. Görsellerin altındaki kaynak bağlantılarından orijinal sayfalara geçebilir veya görselleri büyütebilirsin.`,
        });
      } else if (!deliveredAnyChunk && lastStreamError) {
        const formatted = formatGeminiError(lastStreamError);
        sendEvent({ type: "error", message: formatted.message });
      } else if (
        !deliveredAnyChunk &&
        (command.action === "enable_only" || command.action === "disable_only")
      ) {
        sendEvent({
          type: "chunk",
          text:
            command.action === "enable_only"
              ? "Web erişimini açtım. İnternette neyi araştırmamı istersin?"
              : "Web erişimini kapattım. Normal sohbetimize kaldığımız yerden devam edebiliriz.",
        });
      }

      sendEvent({ type: "done" });
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      sendEvent({ type: "error", message: formatted.message });
      res.end();
    }
  });

  // PERA VISION & File Analysis
  app.post("/api/pera/analyze-file", async (req, res) => {
    try {
      const {
        attachments = [],
        mode = "summary",
        customPrompt = "",
        userProfile,
        memories = [],
      } = req.body as {
        attachments: AttachmentPayload[];
        mode?: "summary" | "deep" | "risks" | "vision" | "custom";
        customPrompt?: string;
        userProfile?: UserProfilePayload;
        memories?: MemoryItemPayload[];
      };

      const analysis = await analyzeFilesAndVision({
        attachments,
        mode,
        customPrompt,
        profile: userProfile,
        memories,
      });

      res.json({ analysis });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // PERA WEB & SECURITY: Website Fraud & Risk Assessment
  app.post("/api/pera/analyze-site", async (req, res) => {
    try {
      const { url = "", userProfile, memories = [] } = req.body as {
        url: string;
        userProfile?: UserProfilePayload;
        memories?: MemoryItemPayload[];
      };

      const report = await analyzeWebsiteRisk({
        rawUrl: url,
        profile: userProfile,
        memories,
      });

      res.json({ report });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // PERA DECISION: 6-Step Project Idea & Option Evaluator
  app.post("/api/pera/decision-analysis", async (req, res) => {
    try {
      const {
        ideaText = "",
        criteria = "",
        userProfile,
        memories = [],
      } = req.body as {
        ideaText: string;
        criteria?: string;
        userProfile?: UserProfilePayload;
        memories?: MemoryItemPayload[];
      };

      if (!ideaText.trim()) {
        res.status(400).json({ error: "Değerlendirilecek fikir veya karar metnini yazın." });
        return;
      }

      const decision = await analyzeDecisionOrIdea({
        ideaText,
        criteria,
        profile: userProfile,
        memories,
      });

      res.json({ decision });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // PERA MEMORY: Candidate extraction for permissioned saving
  app.post("/api/pera/memory-suggest", async (req, res) => {
    try {
      const {
        userMessage = "",
        modelResponse = "",
        existingMemories = [],
      } = req.body as {
        userMessage: string;
        modelResponse: string;
        existingMemories?: MemoryItemPayload[];
      };

      const candidates = await extractCandidateMemories({
        userMessage,
        modelResponse,
        existingMemories,
      });
      res.json({ candidates });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Personalized Recommendations
  app.post("/api/pera/recommendations", async (req, res) => {
    try {
      const { userProfile, recentTopics = [] } = req.body as {
        userProfile?: UserProfilePayload;
        recentTopics?: string[];
      };

      const ai = getCoreClient();
      const today = new Date().toLocaleDateString("tr-TR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      const interests =
        userProfile?.interests && userProfile.interests.length > 0
          ? userProfile.interests.join(", ")
          : "Yazılım & Yapay Zekâ, Robotik & Elektronik, Etik Siber Güvenlik, Uzay & Astrofizik, Tarih & Fetihler, Ekonomi & Strateji, Miğferler & Bilim";

      const role = userProfile?.role || "Meraklı ve üretken mobil kullanıcı";
      const recent =
        recentTopics.length > 0
          ? `Kullanıcının son sohbet konuları: ${recentTopics.slice(0, 6).join(" | ")}.`
          : "Kullanıcı henüz sohbet başlatmadı; ilgi alanlarına göre yüksek değerli öneriler üret.";

      const prompt = [
        `Bugün ${today}.`,
        `Kullanıcı Profili -> Rol: ${role}. İlgi Alanları: ${interests}.`,
        recent,
        `Bu kullanıcı için 5 adet yüksek kaliteli, kişiselleştirilmiş Türkçe öneri kartı oluştur.`,
        `Her öneri; güncel web araştırması, dosya/görsel analizi, site güvenliği veya karar analizi tetikleyebilecek somut bir 'prompt' içermelidir.`,
      ].join("\n");

      const response = await ai.models.generateContent({
        model: PERA_MODELS.fallback,
        contents: prompt,
        config: {
          systemInstruction:
            "Sen Pera'nın kişiselleştirme motorusun. Klişeden uzak, gerçekçi ve kullanıcıya değer üreten Türkçe öneriler üret.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              greetingHeadline: { type: Type.STRING },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    usesWeb: { type: Type.BOOLEAN },
                    accent: { type: Type.STRING },
                  },
                  required: [
                    "id",
                    "category",
                    "title",
                    "reason",
                    "prompt",
                    "usesWeb",
                    "accent",
                  ],
                },
              },
            },
            required: ["greetingHeadline", "cards"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // PERA VOICE: TTS & Transcription
  app.post("/api/pera/speak", async (req, res) => {
    try {
      const { text = "", voiceName = "Zephyr", buddyMode = true } = req.body as {
        text: string;
        voiceName?: string;
        buddyMode?: boolean;
      };
      const result = await synthesizeSpeech({ text, voiceName, buddyMode });
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/pera/transcribe", async (req, res) => {
    try {
      const { audioBase64 = "", mimeType = "audio/webm" } = req.body as {
        audioBase64: string;
        mimeType?: string;
      };
      const text = await transcribeAudioInput({ audioBase64, mimeType });
      res.json({ text });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Pera AI server running on http://0.0.0.0:${PORT}`);
  });
  httpServer.requestTimeout = 0;
  httpServer.keepAliveTimeout = 120000;
  httpServer.headersTimeout = 125000;
}

startServer().catch((err) => {
  console.error("Failed to start Pera AI server:", err);
  process.exit(1);
});
