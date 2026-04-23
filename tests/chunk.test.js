import { describe, it, expect } from "vitest";
import { chunkText } from "../src/chunk.js";

describe("chunkText", () => {
  it("returns empty array for empty string", () => {
    expect(chunkText("")).toEqual([]);
  });

  it("returns a single chunk for short text", () => {
    const result = chunkText("hello world", 800, 120);
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe("hello world");
    expect(result[0].chunkIndex).toBe(0);
  });

  it("assigns sequential chunkIndex values", () => {
    const lines = Array.from({ length: 30 }, (_, i) => `line ${i}: ${"x".repeat(40)}`).join("\n");
    const result = chunkText(lines, 200, 50);
    result.forEach((chunk, i) => expect(chunk.chunkIndex).toBe(i));
  });

  it("splits long text into multiple chunks", () => {
    const lines = Array.from({ length: 30 }, (_, i) => `line ${i}: ${"x".repeat(40)}`).join("\n");
    const result = chunkText(lines, 200, 50);
    expect(result.length).toBeGreaterThan(1);
  });

  it("never cuts a line in half", () => {
    const source = ["const foo = 1;", "const bar = 2;", "const baz = 3;"];
    const result = chunkText(source.join("\n"), 30, 5);
    result.forEach((chunk) => {
      chunk.text.split("\n").forEach((line) => {
        if (line) expect(source).toContain(line);
      });
    });
  });

  it("terminates on a single line longer than the chunk size", () => {
    const text = "x".repeat(5000);
    const result = chunkText(text, 100, 20);
    expect(result.length).toBeGreaterThan(0);
  });

  it("each chunk text is non-empty", () => {
    const lines = Array.from({ length: 20 }, (_, i) => `fn_${i}() {}`).join("\n");
    const result = chunkText(lines, 50, 10);
    result.forEach((chunk) => expect(chunk.text.trim().length).toBeGreaterThan(0));
  });

  it("preserves all lines — no content is lost across chunks", () => {
    const source = Array.from({ length: 40 }, (_, i) => `line_${i}`);
    const result = chunkText(source.join("\n"), 200, 50);
    const allLines = result.flatMap((c) => c.text.split("\n").filter(Boolean));
    // every source line must appear in at least one chunk
    source.forEach((line) => expect(allLines).toContain(line));
  });

  it("two lines whose combined length equals size fit in exactly one chunk (boundary <=)", () => {
    // Two lines of 10 chars each: combined len = 10 + 1(\n) + 10 + 1(\n) = 22.
    // size=22, overlap=0 → both lines fit with <=, but with < the second line
    // overflows into a second chunk because 22 < 22 is false.
    const line = "x".repeat(10);
    const result = chunkText(line + "\n" + line, 22, 0);
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe(line + "\n" + line);
  });

  it("guard: overlap >= chunk range does not produce duplicate or infinite chunks", () => {
    // When overlap is larger than the chunk window, nextStart can walk back to startLine.
    // Without the guard `if (startLine >= endLine) startLine = endLine`, startLine
    // could equal the previous startLine → infinite loop or duplicate chunks.
    const lines = Array.from({ length: 6 }, (_, i) => `L${i}: ${"a".repeat(10)}`).join("\n");
    const result = chunkText(lines, 30, 200); // overlap >> size
    // Must terminate and produce a finite, non-repeating sequence of chunkIndex
    const indices = result.map((c) => c.chunkIndex);
    expect(indices).toEqual([...Array(indices.length).keys()]);
    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThan(50); // sanity: no explosion
  });

  it("overlap — consecutive chunks share at least one line", () => {
    const source = Array.from({ length: 30 }, (_, i) => `fn_${i}() { return ${i}; }`);
    const result = chunkText(source.join("\n"), 200, 60);
    if (result.length < 2) return; // nothing to compare
    for (let i = 0; i < result.length - 1; i++) {
      const linesA = new Set(result[i].text.split("\n").filter(Boolean));
      const linesB = result[i + 1].text.split("\n").filter(Boolean);
      const shared = linesB.filter((l) => linesA.has(l));
      expect(shared.length).toBeGreaterThan(0);
    }
  });
});
