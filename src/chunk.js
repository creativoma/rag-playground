import { CHUNK_SIZE, CHUNK_OVERLAP } from "./config.js";

export function chunkText(text, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  if (!text.trim()) return [];
  const lines = text.split("\n");
  const chunks = [];
  let startLine = 0;

  while (startLine < lines.length) {
    let len = 0;
    let endLine = startLine;

    while (endLine < lines.length && len + lines[endLine].length + 1 <= size) {
      len += lines[endLine].length + 1;
      endLine++;
    }

    if (endLine === startLine) endLine = startLine + 1;

    chunks.push({
      text: lines.slice(startLine, endLine).join("\n"),
      chunkIndex: chunks.length,
    });

    if (endLine >= lines.length) break;

    // walk back `overlap` chars to find the start of the next chunk
    let backLen = 0;
    let nextStart = endLine - 1;
    while (nextStart > startLine && backLen < overlap) {
      backLen += lines[nextStart].length + 1;
      nextStart--;
    }
    startLine = nextStart + 1;
    if (startLine >= endLine) startLine = endLine;
  }

  return chunks;
}
