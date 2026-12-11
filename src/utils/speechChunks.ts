export function cleanSpeechTextClient(markdown: string, maxTotalChars = 16000): string {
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
    .slice(0, maxTotalChars);
}

export function splitSpeechIntoChunks(
  markdown: string,
  maxChunkChars = 1400,
  maxTotalChars = 16000
): string[] {
  const clean = cleanSpeechTextClient(markdown, maxTotalChars);
  if (!clean) return [];
  if (clean.length <= maxChunkChars) return [clean];

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < clean.length && chunks.length < 12) {
    if (clean.length - cursor <= maxChunkChars) {
      const tail = clean.slice(cursor).trim();
      if (tail) chunks.push(tail);
      break;
    }

    const slice = clean.slice(cursor, cursor + maxChunkChars);
    let breakOffset = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("! "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf(".\n"),
      slice.lastIndexOf("!\n"),
      slice.lastIndexOf("?\n")
    );

    if (breakOffset < Math.floor(maxChunkChars * 0.4)) {
      const clauseOffset = Math.max(
        slice.lastIndexOf(", "),
        slice.lastIndexOf("; "),
        slice.lastIndexOf(": ")
      );
      if (clauseOffset >= Math.floor(maxChunkChars * 0.4)) {
        breakOffset = clauseOffset;
      } else {
        const spaceOffset = slice.lastIndexOf(" ");
        breakOffset = spaceOffset > 100 ? spaceOffset : maxChunkChars - 1;
      }
    }

    const pieceEnd = cursor + breakOffset + 1;
    const piece = clean.slice(cursor, pieceEnd).trim();
    if (piece) chunks.push(piece);
    cursor = pieceEnd;
    while (cursor < clean.length && clean[cursor] === " ") {
      cursor += 1;
    }
  }

  return chunks;
}
