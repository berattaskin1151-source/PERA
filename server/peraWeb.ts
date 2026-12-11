import { ThinkingLevel, Type } from "@google/genai";
import {
  buildPeraSystemInstruction,
  getCoreClient,
  getPreferredTextModel,
  isQuotaInCooldown,
  markQuotaCooldown,
  PERA_MODELS,
  type MemoryItemPayload,
  type UserProfilePayload,
} from "./peraCore";
import {
  formatGeminiError,
  safeHostname,
  sanitizeExternalUrl,
} from "./peraSecurity";

export type WebCommandAction =
  | "enable_only"
  | "enable_and_search"
  | "disable_only"
  | "search"
  | "none";

export interface WebCommandIntent {
  action: WebCommandAction;
  query: string;
  urls: string[];
}

export interface WebSearchOutcome {
  attempted: boolean;
  ok: boolean;
  provider: "gemini-grounding" | "web-fallback" | "none";
  summary: string;
  sources: Array<{ title: string; uri: string }>;
  queries: string[];
  errorReason?: string;
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
  return Array.from(new Set(matches)).slice(0, 5);
}

export function containsUrl(text: string): boolean {
  return /https?:\/\/[^\s]+/i.test(text);
}

function normalizeTurkishLower(input: string): string {
  return input
    .toLocaleLowerCase("tr-TR")
    .replace(/\u0307/g, "")
    .trim();
}

const ENABLE_WEB_PREFIX =
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:lütfen\s+)?(?:web['’`]?i\s+a[çc]|webi\s+a[çc]|web\s+a[çc]|web\s+erişimini\s+a[çc]|web\s+özelliğini\s+a[çc]|web\s+modunu\s+a[çc]|internet['’`]?i\s+a[çc]|interneti\s+a[çc]|internet\s+erişimini\s+a[çc]|web['’`]?i\s+aktif\s+et|webi\s+aktif\s+et|online\s+ol|open\s+web|enable\s+web)(?:\s*(?:ve|,|ile|:|-|\s)\s*(.*))?$/;

const DISABLE_WEB_PATTERN =
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:lütfen\s+)?(?:web['’`]?i\s+kapat|webi\s+kapat|web\s+kapat|web\s+erişimini\s+kapat|web\s+özelliğini\s+kapat|web\s+modunu\s+kapat|internet['’`]?i\s+kapat|interneti\s+kapat|internet\s+erişimini\s+kapat|web['’`]?i\s+devre\s+dışı\s+bırak|disable\s+web|close\s+web)(?:\s*(?:lütfen|kanka|pera|[.!?]))*$/;

const EXPLICIT_SEARCH_PATTERNS: RegExp[] = [
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:lütfen\s+)?(?:internette|internetten|internet['’`]?te|web['’`]?de|webde|google['’`]?da|ağda)\s+(?:şunu\s+)?(?:araştır|ara|bul|bak|kontrol\s+et)(?:[:\s,-]+(.*))?$/,
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:lütfen\s+)?(?:internette|internetten|internet['’`]?te|web['’`]?de|webde|google['’`]?da)\s+(.+?)\s+(?:araştır|ara|bul|bak|sorgula)(?:[.!?,\s]*)$/,
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:canlı\s+)?web\s+araması\s+(?:yap|başlat)(?:[:\s,-]+(.*))?$/,
  /^(?:(?:hey|merhaba|selam|kanka|pera)[,\s!]*)*(?:search\s+(?:the\s+)?web|google)\s*(?:for|:)?\s*(.*)$/,
];

function cleanQueryTrail(q: string): string {
  return q
    .replace(/^(?:ve|de|da|şimdi|hemen|lütfen)\s+/i, "")
    .replace(/\s+(?:araştır|ara|bul|bak)\s*[.!?]*$/i, "")
    .trim();
}

function extractOriginalAfterPattern(
  original: string,
  matchedPrefixOrSuffixRegex: RegExp
): string {
  const m = original.match(matchedPrefixOrSuffixRegex);
  return cleanQueryTrail(m?.[1] ?? "");
}

export function parseWebCommand(rawText: string): WebCommandIntent {
  const original = rawText.trim();
  const normalized = normalizeTurkishLower(original);
  const urls = extractUrls(original);
  if (!original) {
    return { action: "none", query: "", urls };
  }

  if (DISABLE_WEB_PATTERN.test(normalized)) {
    return { action: "disable_only", query: "", urls };
  }

  const enableMatch = normalized.match(ENABLE_WEB_PREFIX);
  if (enableMatch) {
    const restNorm = cleanQueryTrail(enableMatch[1] ?? "");
    const strippedRest = restNorm.replace(/^(?:lütfen|kanka|pera|[.!?,])+$/i, "").trim();
    if (!strippedRest) {
      return { action: "enable_only", query: "", urls };
    }
    const offset = enableMatch[1]
      ? normalized.lastIndexOf(enableMatch[1])
      : -1;
    const origRest =
      offset >= 0
        ? cleanQueryTrail(original.slice(offset))
        : strippedRest;
    return { action: "enable_and_search", query: origRest || strippedRest, urls };
  }

  for (const pattern of EXPLICIT_SEARCH_PATTERNS) {
    const m = normalized.match(pattern);
    if (m) {
      const extractedNorm = cleanQueryTrail(m[1] ?? "");
      if (!extractedNorm) {
        return { action: "enable_only", query: "", urls };
      }
      const rawGroup = m[1] ?? "";
      const startIdx = rawGroup ? normalized.indexOf(rawGroup) : -1;
      const origExtracted =
        startIdx >= 0
          ? cleanQueryTrail(original.slice(startIdx, startIdx + rawGroup.length))
          : extractedNorm;
      return { action: "search", query: origExtracted || extractedNorm, urls };
    }
  }

  // Also catch inline phrases like "... internette ara", "... web'de araştır"
  const inlineSearchMatch = normalized.match(
    /(.+?)\s+(?:hakkında\s+)?(?:internette|web['’`]?de|webde|google['’`]?da)\s+(?:araştır|ara|bak)(?:[.!?]*)$/
  );
  if (inlineSearchMatch) {
    const qNorm = cleanQueryTrail(inlineSearchMatch[1] ?? "");
    const rawGroup = inlineSearchMatch[1] ?? "";
    const origQ =
      rawGroup.length > 0
        ? cleanQueryTrail(original.slice(0, rawGroup.length))
        : qNorm;
    return { action: "search", query: origQ || qNorm || original, urls };
  }

  void extractOriginalAfterPattern;
  return { action: "none", query: original, urls };
}

const CASUAL_TOKEN =
  "(?:merhaba|selam|slm|hey|nbr|naber|nasılsın|nasıl\\s+gidiyor|iyi\\s+misin|ne\\s+haber|ne\\s+var\\s+ne\\s+yok|günaydın|iyi\\s+akşamlar|iyi\\s+geceler|hoşça\\s*kal|görüşürüz|teşekkür(?:ler| ederim)?|sağ\\s*ol|eyvallah|tamam|olur|anladım|peki|evet|hayır|harika|süper|güzel|kanka|dostum|pera)";

const CASUAL_CHAT_ONLY = new RegExp(
  `^${CASUAL_TOKEN}(?:[\\s,!.?]+${CASUAL_TOKEN})*[!.,?\\s]*$`
);

const LIVE_SIGNAL_PATTERN =
  /(?:bugün|şimdi|şu\s*an|son\s+dakika|güncel|haber|fiyat|kur|dolar|euro|altın|borsa|bitcoin|hava\s+durumu|maç|skor|puan\s+durumu|seçim|yeni\s+çıkan|2025|2026|kim\s+kazandı|kaç\s+tl|ne\s+zaman|kimdir|nedir|nasıl\s+yapılır|nerede|araştır|kaynak|site|link|url)/;

export function shouldRunLiveWebSearch(params: {
  text: string;
  command: WebCommandIntent;
  webEnabled: boolean;
}): boolean {
  const { text, command, webEnabled } = params;
  if (command.action === "disable_only" || command.action === "enable_only") {
    return false;
  }
  if (command.action === "enable_and_search" || command.action === "search") {
    return true;
  }
  if (!webEnabled) {
    return false;
  }
  if (command.urls.length > 0) {
    return true;
  }
  const normalized = normalizeTurkishLower(text);
  if (!normalized || CASUAL_CHAT_ONLY.test(normalized)) {
    return false;
  }
  if (LIVE_SIGNAL_PATTERN.test(normalized) || normalized.includes("?")) {
    return true;
  }
  // When Web is ON, treat multi-word informational prompts as search-eligible
  const wordCount = normalized.split(/\s+/).length;
  return wordCount >= 4;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPublicWebFallback(
  query: string
): Promise<{
  summary: string;
  sources: Array<{ title: string; uri: string }>;
} | null> {
  const cleanQuery = query.trim().slice(0, 200);
  if (!cleanQuery) return null;

  const sources: Array<{ title: string; uri: string }> = [];
  const snippets: string[] = [];

  // 1) Try DuckDuckGo HTML lightweight results
  try {
    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(
      cleanQuery
    )}`;
    const res = await fetch(ddgUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8",
      },
      signal: AbortSignal.timeout(5500),
    });

    if (res.ok) {
      const html = await res.text();
      const linkRegex =
        /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      const snippetRegex =
        /<(?:a|div)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div)>/gi;

      const links: Array<{ uri: string; title: string }> = [];
      let m: RegExpExecArray | null;
      while ((m = linkRegex.exec(html)) !== null && links.length < 5) {
        let href = m[1];
        const uddgMatch = href.match(/[?&]uddg=([^&]+)/);
        if (uddgMatch) {
          try {
            href = decodeURIComponent(uddgMatch[1]);
          } catch {
            // Keep original
          }
        }
        if (href.startsWith("//")) href = `https:${href}`;
        if (/^https?:\/\//i.test(href) && !href.includes("duckduckgo.com/y.js")) {
          links.push({
            uri: href,
            title: decodeHtmlEntities(m[2]) || safeHostname(href),
          });
        }
      }

      const descList: string[] = [];
      let sm: RegExpExecArray | null;
      while ((sm = snippetRegex.exec(html)) !== null && descList.length < 5) {
        const cleaned = decodeHtmlEntities(sm[1]);
        if (cleaned) descList.push(cleaned);
      }

      links.forEach((link, idx) => {
        sources.push(link);
        const desc = descList[idx] ? ` — ${descList[idx]}` : "";
        snippets.push(`- ${link.title} (${link.uri})${desc}`);
      });
    }
  } catch {
    // Fallback continues to Wikipedia
  }

  // 2) Supplement with DuckDuckGo Instant Answer JSON API if needed
  if (snippets.length === 0) {
    try {
      const iaRes = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(
          cleanQuery
        )}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (iaRes.ok) {
        const ia = (await iaRes.json()) as {
          AbstractText?: string;
          AbstractURL?: string;
          Heading?: string;
          RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
        };
        if (ia.AbstractText) {
          snippets.push(`- ${ia.Heading || cleanQuery}: ${ia.AbstractText}`);
          if (ia.AbstractURL) {
            sources.push({
              title: ia.Heading || safeHostname(ia.AbstractURL),
              uri: ia.AbstractURL,
            });
          }
        }
        for (const rt of ia.RelatedTopics ?? []) {
          if (snippets.length >= 4) break;
          if (rt.Text && rt.FirstURL) {
            snippets.push(`- ${rt.Text} (${rt.FirstURL})`);
            sources.push({
              title: rt.Text.slice(0, 60),
              uri: rt.FirstURL,
            });
          }
        }
      }
    } catch {
      // Ignore secondary failure
    }
  }

  if (snippets.length === 0) {
    return null;
  }

  return {
    summary: snippets.join("\n"),
    sources: sources.slice(0, 6),
  };
}

export async function runWebSearchForChat(params: {
  query: string;
  urls: string[];
}): Promise<WebSearchOutcome> {
  const { query, urls } = params;
  const searchPrompt = [
    `Kullanıcı şu konuda güncel web araması istiyor: "${query}"`,
    urls.length > 0 ? `İncelenecek bağlantılar: ${urls.join(", ")}` : "",
    "Web'de arama yap ve bulduğun temel gerçekleri, tarihleri, rakamları ve kaynakları net, kısa maddeler halinde özetle.",
  ]
    .filter(Boolean)
    .join("\n");

  let lastErrorMessage = "";

  if (!isQuotaInCooldown("grounding:search")) {
    try {
      const ai = getCoreClient();
      const model = getPreferredTextModel();
      const response = await ai.models.generateContent({
        model,
        contents: searchPrompt,
        config: {
          systemInstruction:
            "Sen PERA Web Araştırma modülüsün. Sadece Google Arama sonuçlarına dayanan doğrulanabilir, kısa ve net Türkçe özet üret.",
          ...(model === PERA_MODELS.core
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          tools:
            urls.length > 0
              ? [{ googleSearch: {} }, { urlContext: {} }]
              : [{ googleSearch: {} }],
        },
      });

      const summary = (response.text ?? "").trim();
      const grounding = response.candidates?.[0]?.groundingMetadata;
      const sourceMap = new Map<string, { title: string; uri: string }>();

      for (const gc of grounding?.groundingChunks ?? []) {
        if (gc.web?.uri) {
          sourceMap.set(gc.web.uri, {
            uri: gc.web.uri,
            title: gc.web.title || safeHostname(gc.web.uri),
          });
        }
      }

      const queries = (grounding?.webSearchQueries ?? []).filter(Boolean);
      if (summary || sourceMap.size > 0) {
        return {
          attempted: true,
          ok: true,
          provider: "gemini-grounding",
          summary: summary || "Kaynaklar bulundu.",
          sources: Array.from(sourceMap.values()).slice(0, 8),
          queries: queries.slice(0, 4),
        };
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      lastErrorMessage = formatGeminiError(err).message;
      if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
        markQuotaCooldown("grounding:search", err);
        markQuotaCooldown(getPreferredTextModel(), err);
      }
    }
  }

  // Live public web search fallback when Gemini Grounding is unavailable or in cooldown
  const fallbackResult = await fetchPublicWebFallback(query);
  if (fallbackResult) {
    return {
      attempted: true,
      ok: true,
      provider: "web-fallback",
      summary: fallbackResult.summary,
      sources: fallbackResult.sources,
      queries: [query],
    };
  }

  return {
    attempted: true,
    ok: false,
    provider: "none",
    summary: "",
    sources: [],
    queries: [],
    errorReason:
      lastErrorMessage || "Canlı web arama servisine şu anda ulaşılamıyor.",
  };
}

export interface SiteRiskReport {
  url: string;
  hostname: string;
  riskLevel: "Düşük" | "Orta" | "Yüksek" | "Belirsiz";
  summary: string;
  domainAndCompanyFindings: string[];
  trustSignals: string[];
  redFlags: string[];
  recommendation: string;
  disclaimer: string;
  sources: Array<{ title: string; uri: string }>;
}

export async function analyzeWebsiteRisk(params: {
  rawUrl: string;
  profile?: UserProfilePayload;
  memories?: MemoryItemPayload[];
}): Promise<SiteRiskReport> {
  const checked = sanitizeExternalUrl(params.rawUrl);
  if (!checked.valid || !checked.normalized || !checked.hostname) {
    throw new Error(checked.error || "Geçersiz web adresi.");
  }

  const ai = getCoreClient();
  const prompt = [
    `Aşağıdaki web sitesini ve arkasındaki şirket/markayı bağımsız web araması ve sayfa bağlamı ile incele: ${checked.normalized}`,
    `Alan adı: ${checked.hostname}`,
    `Şunları değerlendir:`,
    `1. Alan adı geçmişi/yapısı ve görünür şirket bilgileri`,
    `2. İletişim bilgileri, şeffaflık ve yasal bildirimler`,
    `3. Bağımsız kaynaklardaki yorumlar, şikayetler ve itibar`,
    `4. Şüpheli ödeme yöntemleri, aşırı indirim veya gerçekçi olmayan vaatler`,
    `5. Genel güvenlik ve itibar göstergeleri`,
    `ÖNEMLİ: Yanıtını sadece geçerli JSON olarak ver (ekstra açıklama metni yazma). Hiçbir sitenin %100 kesin güvenli olduğunu garanti etme.`,
    `JSON şeması:`,
    `{`,
    `  "riskLevel": "Düşük" | "Orta" | "Yüksek" | "Belirsiz",`,
    `  "summary": "2-3 cümlelik genel değerlendirme",`,
    `  "domainAndCompanyFindings": ["madde 1", "madde 2"],`,
    `  "trustSignals": ["olumlu gösterge 1", "olumlu gösterge 2"],`,
    `  "redFlags": ["şüpheli durum veya eksik bilgi 1"],`,
    `  "recommendation": "Kullanıcıya somut eylem tavsiyesi",`,
    `  "disclaimer": "Hiçbir web sitesinin kesinlikle güvenli olduğu garanti edilemez; işlem yapmadan önce resmi kanallardan doğrulayın."`,
    `}`,
  ].join("\n");

  const response = await ai.models.generateContent({
    model: PERA_MODELS.core,
    contents: prompt,
    config: {
      systemInstruction: buildPeraSystemInstruction({
        profile: params.profile,
        memories: params.memories,
        webEnabled: true,
      }),
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      tools: [{ googleSearch: {} }, { urlContext: {} }],
    },
  });

  const rawText = (response.text ?? "").trim();
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  let parsed: Partial<SiteRiskReport> = {};
  if (jsonMatch) {
    try {
      parsed = JSON.parse(jsonMatch[0]) as Partial<SiteRiskReport>;
    } catch {
      parsed = {};
    }
  }

  const sourceMap = new Map<string, { title: string; uri: string }>();
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const gc of chunks) {
    if (gc.web?.uri) {
      sourceMap.set(gc.web.uri, {
        uri: gc.web.uri,
        title: gc.web.title || safeHostname(gc.web.uri),
      });
    }
  }

  return {
    url: checked.normalized,
    hostname: checked.hostname,
    riskLevel:
      parsed.riskLevel &&
      ["Düşük", "Orta", "Yüksek", "Belirsiz"].includes(parsed.riskLevel)
        ? parsed.riskLevel
        : "Belirsiz",
    summary:
      parsed.summary ||
      rawText.slice(0, 600) ||
      "Site hakkında yeterli doğrulama verisi elde edilemedi.",
    domainAndCompanyFindings: Array.isArray(parsed.domainAndCompanyFindings)
      ? parsed.domainAndCompanyFindings
      : [],
    trustSignals: Array.isArray(parsed.trustSignals) ? parsed.trustSignals : [],
    redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags : [],
    recommendation:
      parsed.recommendation ||
      "Resmi ticaret sicil kayıtlarını, bağımsız kullanıcı şikayetlerini ve ödeme yöntemlerini dikkatle kontrol edin.",
    disclaimer:
      parsed.disclaimer ||
      "Hiçbir internet sitesinin kesinlikle güvenli olduğu garanti edilemez. Ödeme veya kişisel veri paylaşmadan önce ek doğrulama yapın.",
    sources: Array.from(sourceMap.values()).slice(0, 8),
  };
}

export async function analyzeDecisionOrIdea(params: {
  ideaText: string;
  criteria?: string;
  profile?: UserProfilePayload;
  memories?: MemoryItemPayload[];
}) {
  const ai = getCoreClient();
  const prompt = [
    `Kullanıcı bir proje fikri veya karar konusu sundu:`,
    params.ideaText.trim(),
    params.criteria?.trim() ? `Özel öncelik/kısıtlar: ${params.criteria.trim()}` : "",
    `Bunu 6 adımlı PERA Analiz ve Karar Sistemi ile değerlendir: (1) Fikri analiz et, (2) Güçlü yönler, (3) Zayıf yönler, (4) Olası sorunlar, (5) Alternatifler, (6) En mantıklı seçenek ve gerekçesi. Tüm çıktıyı Türkçe ver.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const response = await ai.models.generateContent({
    model: PERA_MODELS.core,
    contents: prompt,
    config: {
      systemInstruction: buildPeraSystemInstruction({
        profile: params.profile,
        memories: params.memories,
        webEnabled: false,
      }),
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          ideaAnalysis: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          potentialRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
          alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedOption: { type: Type.STRING },
          justification: { type: Type.STRING },
        },
        required: [
          "title",
          "ideaAnalysis",
          "strengths",
          "weaknesses",
          "potentialRisks",
          "alternatives",
          "recommendedOption",
          "justification",
        ],
      },
    },
  });

  return JSON.parse((response.text ?? "{}").trim());
}
