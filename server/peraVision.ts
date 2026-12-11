import { Type, type Part } from "@google/genai";
import {
  buildPeraSystemInstruction,
  getCoreClient,
  PERA_MODELS,
  type MemoryItemPayload,
  type UserProfilePayload,
} from "./peraCore";

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  size: number;
  base64?: string;
  textContent?: string;
}

const INLINE_MIME_PREFIXES = ["image/", "audio/", "video/"];
const INLINE_EXACT_MIMES = new Set(["application/pdf"]);

export function buildPartsFromMessage(
  text: string,
  attachments?: AttachmentPayload[]
): Part[] {
  const parts: Part[] = [];

  if (attachments && attachments.length > 0) {
    for (const file of attachments) {
      const mime = file.mimeType || "application/octet-stream";
      const isInlineSupported =
        INLINE_MIME_PREFIXES.some((p) => mime.startsWith(p)) ||
        INLINE_EXACT_MIMES.has(mime);

      if (isInlineSupported && file.base64) {
        parts.push({
          inlineData: {
            mimeType: mime,
            data: file.base64,
          },
        });
      } else if (file.textContent !== undefined) {
        const clipped =
          file.textContent.length > 120000
            ? file.textContent.slice(0, 120000) +
              "\n...[içerik uzunluğu nedeniyle kırpıldı]"
            : file.textContent;
        parts.push({
          text: `[Ekli Dosya: ${file.name} (${mime})]\n\`\`\`\n${clipped}\n\`\`\``,
        });
      } else if (file.base64) {
        try {
          const decoded = Buffer.from(file.base64, "base64").toString("utf-8");
          parts.push({
            text: `[Ekli Dosya: ${file.name} (${mime})]\n\`\`\`\n${decoded.slice(0, 120000)}\n\`\`\``,
          });
        } catch {
          parts.push({
            text: `[Ekli Dosya: ${file.name} (${mime}, ${file.size} bayt)]`,
          });
        }
      }
    }
  }

  if (text && text.trim().length > 0) {
    parts.push({ text: text.trim() });
  } else if (parts.length > 0) {
    parts.push({
      text: "Bu görseli veya dosyayı ayrıntılı şekilde analiz et; nesneleri, metinleri, grafikleri ve önemli bulguları açıkla.",
    });
  }

  return parts;
}

export async function analyzeFilesAndVision(params: {
  attachments: AttachmentPayload[];
  mode?: "summary" | "deep" | "risks" | "vision" | "custom";
  customPrompt?: string;
  profile?: UserProfilePayload;
  memories?: MemoryItemPayload[];
}) {
  if (!Array.isArray(params.attachments) || params.attachments.length === 0) {
    throw new Error("Analiz için en az bir görsel veya dosya yükleyin.");
  }

  const modeInstructions: Record<string, string> = {
    summary:
      "Yüklenen dosya(ların) net bir yönetici özetini çıkar, temel veri/bulguları madde madde sırala ve sonraki adımları öner.",
    deep:
      "Yüklenen dosya(ları) teknik ve yapısal olarak derinlemesine analiz et. Örüntüleri, verileri, argümanları ve gizli detayları ortaya koy.",
    risks:
      "Dosya(lardaki) kritik riskleri, tutarsızlıkları, açık noktaları ve geliştirme fırsatlarını tespit et.",
    vision:
      "PERA VISION görsel algılama modundasın: Fotoğraftaki nesneleri, ekran görüntüsü öğelerini, grafik ve tabloları, belgelerdeki görsel bilgileri eksiksiz tanımla ve anlamlandır.",
    custom:
      params.customPrompt?.trim() ||
      "Dosyayı kullanıcının sorusu doğrultusunda eksiksiz analiz et.",
  };

  const mode = params.mode || "summary";
  const analysisPrompt = `${modeInstructions[mode] ?? modeInstructions.summary}${
    params.customPrompt && mode !== "custom"
      ? `\nEk kullanıcı notu: ${params.customPrompt}`
      : ""
  }\nYanıtı tamamen Türkçe olarak üret.`;

  const ai = getCoreClient();
  const parts = buildPartsFromMessage(analysisPrompt, params.attachments);

  const response = await ai.models.generateContent({
    model: PERA_MODELS.core,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: buildPeraSystemInstruction({
        profile: params.profile,
        memories: params.memories,
        webEnabled: false,
      }),
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Analiz edilen içerik için kısa, net Türkçe başlık.",
          },
          fileTypeSummary: {
            type: Type.STRING,
            description: "Dosyanın veya görselin türü ve kapsamı hakkında 1 cümle.",
          },
          executiveSummary: {
            type: Type.STRING,
            description: "Kapsamlı ama öz Türkçe özet (3-5 cümle).",
          },
          keyFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "4-6 adet somut bulgu veya görsel tanımlama.",
          },
          actionItems: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Kullanıcının hemen uygulayabileceği 3-4 somut öneri.",
          },
          followUpQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Kullanıcının Pera sohbetinde sorabileceği 3 devam sorusu.",
          },
        },
        required: [
          "title",
          "fileTypeSummary",
          "executiveSummary",
          "keyFindings",
          "actionItems",
          "followUpQuestions",
        ],
      },
    },
  });

  return JSON.parse((response.text ?? "{}").trim());
}
