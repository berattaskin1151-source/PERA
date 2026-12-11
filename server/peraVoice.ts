import { getCoreClient, getTtsClient, PERA_MODELS } from "./peraCore";

const ALLOWED_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);
const MAX_SPEECH_CHARS = 16000;
const SINGLE_TTS_SEGMENT_CHARS = 1600;
const MAX_TTS_SEGMENTS = 10;

export function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " Kod bloğu ekranda paylaşıldı. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>-]{1,3}/g, " ")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SPEECH_CHARS);
}

export function splitSpeechChunks(
  text: string,
  maxChunkChars = SINGLE_TTS_SEGMENT_CHARS
): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxChunkChars) return [normalized];

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < normalized.length && chunks.length < MAX_TTS_SEGMENTS) {
    if (normalized.length - cursor <= maxChunkChars) {
      const tail = normalized.slice(cursor).trim();
      if (tail) chunks.push(tail);
      break;
    }

    const windowEnd = cursor + maxChunkChars;
    const slice = normalized.slice(cursor, windowEnd);

    // Prefer splitting at sentence end, then comma/semicolon, then space
    let breakOffset = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("! "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf(".\n"),
      slice.lastIndexOf("!\n"),
      slice.lastIndexOf("?\n")
    );

    if (breakOffset < Math.floor(maxChunkChars * 0.45)) {
      const clauseOffset = Math.max(
        slice.lastIndexOf(", "),
        slice.lastIndexOf("; "),
        slice.lastIndexOf(": ")
      );
      if (clauseOffset >= Math.floor(maxChunkChars * 0.45)) {
        breakOffset = clauseOffset;
      } else {
        const spaceOffset = slice.lastIndexOf(" ");
        breakOffset = spaceOffset > 100 ? spaceOffset : maxChunkChars - 1;
      }
    }

    const pieceEnd = cursor + breakOffset + 1;
    const piece = normalized.slice(cursor, pieceEnd).trim();
    if (piece) chunks.push(piece);
    cursor = pieceEnd;
    while (cursor < normalized.length && normalized[cursor] === " ") {
      cursor += 1;
    }
  }

  return chunks;
}

function mergeWavBuffers(wavBuffers: Buffer[]): Buffer {
  if (wavBuffers.length === 1) return wavBuffers[0];

  const first = wavBuffers[0];
  if (
    first.length < 44 ||
    first.toString("ascii", 0, 4) !== "RIFF" ||
    first.toString("ascii", 8, 12) !== "WAVE"
  ) {
    return first;
  }

  const findDataChunk = (buf: Buffer): { offset: number; size: number } | null => {
    let pos = 12;
    while (pos + 8 <= buf.length) {
      const id = buf.toString("ascii", pos, pos + 4);
      const size = buf.readUInt32LE(pos + 4);
      if (id === "data") {
        return { offset: pos + 8, size: Math.min(size, buf.length - (pos + 8)) };
      }
      pos += 8 + size + (size % 2);
    }
    return null;
  };

  const firstData = findDataChunk(first);
  if (!firstData) return first;

  const header = Buffer.from(first.subarray(0, firstData.offset));
  const pcmParts: Buffer[] = [
    first.subarray(firstData.offset, firstData.offset + firstData.size),
  ];

  for (let i = 1; i < wavBuffers.length; i++) {
    const seg = wavBuffers[i];
    const segData = findDataChunk(seg);
    if (segData && segData.size > 0) {
      pcmParts.push(seg.subarray(segData.offset, segData.offset + segData.size));
    }
  }

  const combinedPcm = Buffer.concat(pcmParts);
  const out = Buffer.concat([header, combinedPcm]);
  out.writeUInt32LE(out.length - 8, 4);
  out.writeUInt32LE(combinedPcm.length, firstData.offset - 4);
  return out;
}

async function synthesizeSingleSegment(params: {
  text: string;
  voiceName: string;
  stylePrompt: string;
}): Promise<Buffer> {
  const ttsAi = getTtsClient();
  const response = await ttsAi.models.generateContent({
    model: PERA_MODELS.tts,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: params.stylePrompt,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName },
        },
      },
    },
  });

  const audioBase64 =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

  if (!audioBase64) {
    throw new Error("Ses çıktısı üretilemedi.");
  }

  return Buffer.from(audioBase64, "base64");
}

export async function synthesizeSpeech(params: {
  text: string;
  voiceName?: string;
  buddyMode?: boolean;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const spokenText = cleanTextForSpeech(params.text);
  if (!spokenText) {
    throw new Error("Seslendirilecek metin boş.");
  }

  const validVoice =
    params.voiceName && ALLOWED_VOICES.has(params.voiceName)
      ? params.voiceName
      : "Zephyr";

  const stylePrompt = params.buddyMode
    ? "Graceful, refined 19 to 20-year-old young woman voice; soft, bright, warm, gently lively, and naturally expressive with clear and elegant diction"
    : "Graceful, poised 19 to 20-year-old young woman voice; soft, refined, calm, articulate, and effortlessly elegant";

  const segments = splitSpeechChunks(spokenText, SINGLE_TTS_SEGMENT_CHARS);
  const wavSegments: Buffer[] = [];

  for (const segment of segments) {
    const buf = await synthesizeSingleSegment({
      text: segment,
      voiceName: validVoice,
      stylePrompt,
    });
    wavSegments.push(buf);
  }

  const merged = mergeWavBuffers(wavSegments);
  return { audioBase64: merged.toString("base64"), mimeType: "audio/wav" };
}

export async function transcribeAudioInput(params: {
  audioBase64: string;
  mimeType?: string;
}): Promise<string> {
  if (!params.audioBase64) {
    throw new Error("Ses verisi bulunamadı.");
  }

  const ai = getCoreClient();
  const response = await ai.models.generateContent({
    model: PERA_MODELS.transcribe,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType || "audio/webm",
            data: params.audioBase64,
          },
        },
        {
          text: "Bu ses kaydını konuşulan dilde (genellikle Türkçe veya konuşulan diğer diller) eksiksiz ve noktalama işaretleriyle yazıya dök. Sadece döküm metnini döndür.",
        },
      ],
    },
  });

  return (response.text ?? "").trim();
}
