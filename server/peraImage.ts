import {
  getCoreClient,
  isQuotaInCooldown,
  markQuotaCooldown,
  PERA_MODELS,
} from "./peraCore";
import { safeHostname } from "./peraSecurity";

export const USER_DAILY_PHOTO_LIMIT = 10;
export const PERA_DAILY_PHOTO_LIMIT = 15;
export const AI_IMAGE_GENERATION_ENABLED = false;

export interface PeraImageItem {
  id: string;
  url: string;
  thumbnailUrl?: string;
  title: string;
  prompt?: string;
  sourceUrl?: string;
  origin: "generated" | "web";
}

export type ImageIntentType = "web_photo" | "generate_disabled" | "none";

export interface ImageIntentResult {
  type: ImageIntentType;
  topic: string;
  requestedCount: number;
}

interface DailyQuotaBucket {
  dateKey: string;
  userSent: number;
  peraSent: number;
}

let dailyQuota: DailyQuotaBucket = {
  dateKey: getTodayDateKey(),
  userSent: 0,
  peraSent: 0,
};

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function ensureCurrentQuotaBucket(): DailyQuotaBucket {
  const today = getTodayDateKey();
  if (dailyQuota.dateKey !== today) {
    dailyQuota = { dateKey: today, userSent: 0, peraSent: 0 };
  }
  return dailyQuota;
}

export function getPhotoQuotaStatus(clientUserSentHint?: number, clientPeraSentHint?: number) {
  const bucket = ensureCurrentQuotaBucket();
  if (typeof clientUserSentHint === "number" && clientUserSentHint > bucket.userSent) {
    bucket.userSent = Math.min(USER_DAILY_PHOTO_LIMIT, clientUserSentHint);
  }
  if (typeof clientPeraSentHint === "number" && clientPeraSentHint > bucket.peraSent) {
    bucket.peraSent = Math.min(PERA_DAILY_PHOTO_LIMIT, clientPeraSentHint);
  }
  return {
    dateKey: bucket.dateKey,
    userSentToday: bucket.userSent,
    userDailyLimit: USER_DAILY_PHOTO_LIMIT,
    userRemaining: Math.max(0, USER_DAILY_PHOTO_LIMIT - bucket.userSent),
    peraSentToday: bucket.peraSent,
    peraDailyLimit: PERA_DAILY_PHOTO_LIMIT,
    peraRemaining: Math.max(0, PERA_DAILY_PHOTO_LIMIT - bucket.peraSent),
  };
}

export function consumeUserPhotoQuota(count: number): {
  allowed: boolean;
  status: ReturnType<typeof getPhotoQuotaStatus>;
} {
  const bucket = ensureCurrentQuotaBucket();
  if (count <= 0) {
    return { allowed: true, status: getPhotoQuotaStatus() };
  }
  if (bucket.userSent + count > USER_DAILY_PHOTO_LIMIT) {
    return { allowed: false, status: getPhotoQuotaStatus() };
  }
  bucket.userSent += count;
  return { allowed: true, status: getPhotoQuotaStatus() };
}

export function consumePeraPhotoQuota(requestedCount: number): {
  grantedCount: number;
  status: ReturnType<typeof getPhotoQuotaStatus>;
} {
  const bucket = ensureCurrentQuotaBucket();
  const remaining = Math.max(0, PERA_DAILY_PHOTO_LIMIT - bucket.peraSent);
  const grantedCount = Math.min(Math.max(0, requestedCount), remaining);
  bucket.peraSent += grantedCount;
  return { grantedCount, status: getPhotoQuotaStatus() };
}

function normalizeTr(text: string): string {
  return text.toLocaleLowerCase("tr-TR").replace(/\u0307/g, "").trim();
}

function cleanWebImageTopic(normText: string, fallback: string): string {
  const cleaned = normText
    .replace(/web['’`]?(?:ten|den|de|e|üzerinden)\b/gi, " ")
    .replace(/internet(?:ten|te| üzerinden)\b/gi, " ")
    .replace(/google['’`]?(?:dan|den|da|de|a|e| üzerinden)?\b/gi, " ")
    .replace(/googled[ae]n\b/gi, " ")
    .replace(/google\s+görseller(?:den|de)?\b/gi, " ")
    .replace(
      /(?:^|\s)(?:bana|lütfen|kanka|pera|gerçek|wikimedia|ücretsiz|bedava|fotoğraflarını|fotoğrafları|fotoğrafını|fotoğrafı|fotografını|fotografı|fotosunu|foto|resimlerini|resimleri|resmini|resmi|görsellerini|görselleri|görselini|görseli|bulur\s*musun|getirir\s*misin|gösterir\s*misin|atar\s*mısın|gönderir\s*misin|verir\s*misin|arar\s*mısın|bul|getir|göster|goster|al|ara|araştır|paylaş|at|gönder|ver|listele|bak|[1-4]\s*(?:adet|tane))(?=\s|$)/gi,
      " "
    )
    .replace(/[?!.,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned || fallback;
}

export function parseImageIntent(
  rawText: string,
  options?: { hasUserImageAttachment?: boolean }
): ImageIntentResult {
  const original = rawText.trim();
  const norm = normalizeTr(original);

  let requestedCount = 3;
  const countMatch = norm.match(
    /\b([1-4])\s*(?:adet|tane)?\s*(?:foto|fotoğraf|fotograf|resim|görsel|gorsel)/
  );
  if (countMatch) {
    requestedCount = Math.min(4, Math.max(1, Number(countMatch[1]) || 3));
  }

  if (!original) {
    return { type: "none", topic: "", requestedCount: 3 };
  }

  // If the user attached their own image and is asking about THIS attached image, analyze it instead of searching
  if (
    options?.hasUserImageAttachment &&
    /(?:bu|şu|ekteki|gönderdiğim|attığım|yüklediğim)\s+(?:foto|fotoğraf|fotograf|görsel|gorsel|resim|resm[iı])/i.test(
      norm
    )
  ) {
    return { type: "none", topic: original, requestedCount: 3 };
  }

  const hasVisualNoun =
    /(?:fotoğraf|fotograf|foto|fotosu|görsel|gorsel|resim|resm[iı]|wallpaper|duvar\s*kağıdı|portre|illüstrasyon|illustrasyon|çizim|cizim)/i.test(
      norm
    );

  // Explicit AI image generation requests (currently disabled per user instruction)
  const explicitAiGen =
    !AI_IMAGE_GENERATION_ENABLED &&
    hasVisualNoun &&
    /(?:yapay\s*zek[aâ]|ai\s*(?:ile)?\s*(?:üret|oluştur|çiz)|üret|uret|oluştur|olustur|yarat|çiz|ciz|tasarla|renderla|generate|draw)/i.test(
      norm
    ) &&
    !/(?:web['’`]?(?:ten|den|de|üzerinden)|internetten|internette|google|googleden|ara|bul)/i.test(
      norm
    );

  if (explicitAiGen) {
    return {
      type: "generate_disabled",
      topic: cleanWebImageTopic(norm, original),
      requestedCount,
    };
  }

  // Google & Web photo lookup intent
  const explicitGoogleOrWebSource =
    /(?:web['’`]?(?:ten|den|de|üzerinden)|internet(?:ten|te|üzerinden)|google['’`]?(?:dan|den|da|de)?|googled[ae]n|google\s+görsel|wikimedia)/i.test(
      norm
    );
  const visualLookupVerb =
    /(?:bul|getir|göster|goster|al|ara|araştır|paylaş|at|gönder|ver|listele|görmek\s*istiyorum|lazım|var\s*mı)/i.test(
      norm
    );

  if (hasVisualNoun && (explicitGoogleOrWebSource || visualLookupVerb)) {
    return {
      type: "web_photo",
      topic: cleanWebImageTopic(norm, original),
      requestedCount,
    };
  }

  return { type: "none", topic: original, requestedCount: 3 };
}

async function buildWebPhotoSearchKeywords(userTopic: string): Promise<string[]> {
  const raw = userTopic.trim();
  const translated: string[] = [];
  if (!isQuotaInCooldown(PERA_MODELS.fallback)) {
    try {
      const ai = getCoreClient();
      const res = await ai.models.generateContent({
        model: PERA_MODELS.fallback,
        contents: `Convert this photo search topic into 2 concise search queries (1 Turkish/original query and 1 English/international query, separated by "|") for Google/web image search. Return ONLY the queries separated by "|", no explanation: "${raw}"`,
      });
      const out = (res.text ?? "").trim().replace(/["'\n]/g, " ");
      for (const part of out.split("|")) {
        const cleaned = part.trim();
        if (cleaned) translated.push(cleaned);
      }
    } catch (err) {
      markQuotaCooldown(PERA_MODELS.fallback, err);
    }
  }
  return Array.from(new Set([raw, ...translated])).filter(Boolean);
}

async function searchDuckDuckGoImages(
  query: string,
  limit: number
): Promise<PeraImageItem[]> {
  const results: PeraImageItem[] = [];
  try {
    const landingRes = await fetch(
      `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8",
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!landingRes.ok) return results;
    const html = await landingRes.text();
    const vqd =
      html.match(/vqd=["']([^"']+)["']/)?.[1] ||
      html.match(/vqd=([0-9-]+)/)?.[1];
    if (!vqd) return results;

    const apiRes = await fetch(
      `https://duckduckgo.com/i.js?l=tr-tr&o=json&q=${encodeURIComponent(
        query
      )}&vqd=${encodeURIComponent(vqd)}&f=,,,&p=1`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Referer: "https://duckduckgo.com/",
        },
        signal: AbortSignal.timeout(5500),
      }
    );
    if (!apiRes.ok) return results;

    const data = (await apiRes.json()) as {
      results?: Array<{
        title?: string;
        image?: string;
        thumbnail?: string;
        url?: string;
      }>;
    };

    for (const item of data.results ?? []) {
      if (results.length >= limit * 2) break;
      if (item.image && /^https:\/\//i.test(item.image)) {
        results.push({
          id: `ddg-${Date.now()}-${results.length}`,
          url: item.image,
          thumbnailUrl:
            item.thumbnail && /^https:\/\//i.test(item.thumbnail)
              ? item.thumbnail
              : undefined,
          title: item.title || query,
          sourceUrl:
            item.url && /^https?:\/\//i.test(item.url) ? item.url : item.image,
          origin: "web",
        });
      }
    }
  } catch {
    // Non-fatal; next source continues
  }
  return results;
}

async function searchBingImages(
  query: string,
  limit: number
): Promise<PeraImageItem[]> {
  const results: PeraImageItem[] = [];
  try {
    const res = await fetch(
      `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8",
        },
        signal: AbortSignal.timeout(5500),
      }
    );
    if (!res.ok) return results;
    const html = await res.text();
    const mMatches = [...html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/g)].map(
      (m) => m[1]
    );
    const pMatches = [...html.matchAll(/purl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/g)].map(
      (m) => m[1]
    );
    const tMatches = [...html.matchAll(/turl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/g)].map(
      (m) => m[1]
    );

    for (let i = 0; i < mMatches.length && results.length < limit * 2; i++) {
      const imgUrl = mMatches[i];
      if (!/^https:\/\//i.test(imgUrl)) continue;
      results.push({
        id: `bing-${Date.now()}-${i}`,
        url: imgUrl,
        thumbnailUrl:
          tMatches[i] && /^https:\/\//i.test(tMatches[i])
            ? tMatches[i]
            : undefined,
        title: `${query} (${safeHostname(pMatches[i] || imgUrl)})`,
        sourceUrl: pMatches[i] || imgUrl,
        origin: "web",
      });
    }
  } catch {
    // Non-fatal; Wikimedia / Wikipedia continue
  }
  return results;
}

async function searchGoogleGroundingImages(
  query: string,
  limit: number
): Promise<PeraImageItem[]> {
  if (isQuotaInCooldown("grounding:search")) return [];
  const results: PeraImageItem[] = [];
  try {
    const ai = getCoreClient();
    const response = await ai.models.generateContent({
      model: PERA_MODELS.fallback,
      contents: `Find official, Wikipedia, Wikimedia Commons, or news photography pages for: ${query}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const pagePromises = chunks.slice(0, 4).map(async (gc, idx) => {
      const uri = gc.web?.uri;
      if (!uri) return null;
      try {
        const pageRes = await fetch(uri, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36",
          },
          redirect: "follow",
          signal: AbortSignal.timeout(4000),
        });
        if (!pageRes.ok) return null;
        const finalUrl = pageRes.url || uri;
        const pageHtml = await pageRes.text();
        const og =
          pageHtml.match(
            /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i
          )?.[1] ||
          pageHtml.match(
            /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i
          )?.[1];
        if (og && /^https:\/\//i.test(og) && !/\.(?:svg|ico)(\?|$)/i.test(og)) {
          return {
            id: `ggl-${Date.now()}-${idx}`,
            url: og,
            title: gc.web?.title || query,
            sourceUrl: finalUrl,
            origin: "web" as const,
          };
        }
      } catch {
        return null;
      }
      return null;
    });

    const settled = await Promise.all(pagePromises);
    for (const item of settled) {
      if (item && results.length < limit) {
        results.push(item);
      }
    }
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
      markQuotaCooldown("grounding:search", err);
    }
  }
  return results;
}

export async function searchWebPhotos(params: {
  topic: string;
  limit: number;
}): Promise<PeraImageItem[]> {
  const limit = Math.max(1, Math.min(4, params.limit));
  const queriesToTry = await buildWebPhotoSearchKeywords(params.topic);
  const primaryQuery = queriesToTry[0] || params.topic.trim();
  const secondaryQuery = queriesToTry[1] || primaryQuery;

  const collected: PeraImageItem[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (item: PeraImageItem) => {
    if (collected.length >= limit) return;
    if (!item.url || !/^https:\/\//i.test(item.url)) return;
    if (seenUrls.has(item.url)) return;
    seenUrls.add(item.url);
    collected.push({
      ...item,
      sourceUrl:
        item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl)
          ? item.sourceUrl
          : item.url,
    });
  };

  // Run Google Search Grounding + DuckDuckGo Images + Bing Images in parallel for broad, fast real-world photos
  const [googleItems, ddgItems, bingItems] = await Promise.all([
    searchGoogleGroundingImages(primaryQuery, limit),
    searchDuckDuckGoImages(primaryQuery, limit),
    searchBingImages(primaryQuery, limit),
  ]);

  for (const item of [...googleItems, ...ddgItems, ...bingItems]) {
    pushUnique(item);
  }

  // Supplement with Wikimedia Commons & Openverse & Wikipedia PageImages if needed
  for (const q of [secondaryQuery, primaryQuery]) {
    if (collected.length >= limit) break;

    // Wikimedia Commons API
    try {
      const wmUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        q
      )}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&format=json`;
      const res = await fetch(wmUrl, { signal: AbortSignal.timeout(5500) });
      if (res.ok) {
        const data = (await res.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                imageinfo?: Array<{
                  url?: string;
                  thumburl?: string;
                  descriptionurl?: string;
                  mime?: string;
                }>;
              }
            >;
          };
        };

        for (const page of Object.values(data.query?.pages ?? {})) {
          if (collected.length >= limit) break;
          const info = page.imageinfo?.[0];
          const mime = info?.mime ?? "";
          const imgUrl = info?.thumburl || info?.url;
          if (
            imgUrl &&
            (mime === "image/jpeg" || mime === "image/png" || mime === "image/webp")
          ) {
            const cleanTitle = (page.title || q)
              .replace(/^File:/i, "")
              .replace(/\.[a-z0-9]+$/i, "")
              .replace(/_/g, " ");
            pushUnique({
              id: `wm-${Date.now()}-${collected.length}`,
              url: imgUrl,
              title: cleanTitle,
              sourceUrl: info?.descriptionurl || imgUrl,
              origin: "web",
            });
          }
        }
      }
    } catch {
      // Continue
    }

    // Openverse API
    if (collected.length < limit) {
      try {
        const ovUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
          q
        )}&page_size=6`;
        const res = await fetch(ovUrl, { signal: AbortSignal.timeout(5500) });
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{
              title?: string;
              url?: string;
              thumbnail?: string;
              foreign_landing_url?: string;
            }>;
          };
          for (const item of data.results ?? []) {
            if (collected.length >= limit) break;
            const imgUrl = item.url || item.thumbnail;
            if (imgUrl) {
              pushUnique({
                id: `ov-${Date.now()}-${collected.length}`,
                url: imgUrl,
                thumbnailUrl:
                  item.thumbnail && /^https:\/\//i.test(item.thumbnail)
                    ? item.thumbnail
                    : undefined,
                title: item.title || safeHostname(imgUrl),
                sourceUrl: item.foreign_landing_url || imgUrl,
                origin: "web",
              });
            }
          }
        }
      } catch {
        // Continue
      }
    }

    // Wikipedia PageImages (tr + en)
    if (collected.length < limit) {
      for (const wikiHost of ["tr.wikipedia.org", "en.wikipedia.org"]) {
        if (collected.length >= limit) break;
        try {
          const wpUrl = `https://${wikiHost}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
            q
          )}&gsrlimit=4&prop=pageimages|info&inprop=url&pithumbsize=1024&format=json`;
          const res = await fetch(wpUrl, { signal: AbortSignal.timeout(4500) });
          if (res.ok) {
            const data = (await res.json()) as {
              query?: {
                pages?: Record<
                  string,
                  {
                    title?: string;
                    fullurl?: string;
                    thumbnail?: { source?: string };
                  }
                >;
              };
            };
            for (const page of Object.values(data.query?.pages ?? {})) {
              if (collected.length >= limit) break;
              const imgUrl = page.thumbnail?.source;
              if (imgUrl && !/\.(?:svg|gif)(\?|$)/i.test(imgUrl)) {
                pushUnique({
                  id: `wp-${Date.now()}-${collected.length}`,
                  url: imgUrl,
                  title: page.title || q,
                  sourceUrl: page.fullurl || imgUrl,
                  origin: "web",
                });
              }
            }
          }
        } catch {
          // Ignore
        }
      }
    }
  }

  return collected.slice(0, limit);
}
