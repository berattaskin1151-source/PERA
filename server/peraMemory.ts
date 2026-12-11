import { Type } from "@google/genai";
import { getCoreClient, PERA_MODELS, type MemoryItemPayload } from "./peraCore";

export async function extractCandidateMemories(params: {
  userMessage: string;
  modelResponse: string;
  existingMemories: MemoryItemPayload[];
}): Promise<Array<{ category: MemoryItemPayload["category"]; content: string }>> {
  if (!params.userMessage.trim()) return [];

  try {
    const ai = getCoreClient();
    const existingText =
      params.existingMemories.length > 0
        ? params.existingMemories.map((m) => `- ${m.content}`).join("\n")
        : "Yok";

    const prompt = [
      "Kullanıcının son mesajını incele ve uzun süreli hafızaya (PERA MEMORY) kaydedilmeye değer, kalıcı bilgi olup olmadığını değerlendir.",
      "Sadece gerçekten kalıcı tercih, devam eden proje, alınan karar, hedef veya kişisel bağlam varsa çıkar; geçici soruları veya genel bilgileri ASLA çıkarma.",
      `Mevcut kayıtlı hafızalar (bunları tekrar etme):\n${existingText}`,
      `Kullanıcı mesajı: ${params.userMessage}`,
    ].join("\n\n");

    const response = await ai.models.generateContent({
      model: PERA_MODELS.fallback,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            candidates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: {
                    type: Type.STRING,
                    description:
                      "preference, project, decision, goal veya fact değerlerinden biri.",
                  },
                  content: {
                    type: Type.STRING,
                    description: "Kısa, net Türkçe hafıza cümlesi (1 cümle).",
                  },
                },
                required: ["category", "content"],
              },
            },
          },
          required: ["candidates"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      candidates?: Array<{ category: string; content: string }>;
    };

    const validCats = new Set([
      "preference",
      "project",
      "decision",
      "goal",
      "fact",
    ]);
    return (parsed.candidates ?? [])
      .filter((c) => c.content && validCats.has(c.category))
      .slice(0, 2)
      .map((c) => ({
        category: c.category as MemoryItemPayload["category"],
        content: c.content.trim(),
      }));
  } catch {
    return [];
  }
}
