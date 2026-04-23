import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { loadFiles } from "../src/loadFiles.js";
import fs from "fs-extra";
import path from "path";
import os from "os";

describe("loadFiles", () => {
  let tmpDir;

  beforeAll(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rag-test-"));
    await fs.writeFile(path.join(tmpDir, "index.js"), 'console.log("hello")');
    await fs.writeFile(path.join(tmpDir, "README.md"), "# Hello");
    await fs.writeFile(path.join(tmpDir, "script.py"), "print('hello')");
    await fs.writeFile(path.join(tmpDir, "image.png"), Buffer.alloc(10));
    await fs.writeFile(path.join(tmpDir, ".env"), "SECRET=abc123");
    await fs.writeFile(path.join(tmpDir, "pnpm-lock.yaml"), "lockfileVersion: 6");
  });

  afterAll(async () => {
    await fs.remove(tmpDir);
  });

  it("loads js, md, and py files", async () => {
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    expect(names).toContain("index.js");
    expect(names).toContain("README.md");
    expect(names).toContain("script.py");
  });

  it("ignores unsupported extensions (.png)", async () => {
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    expect(names).not.toContain("image.png");
  });

  it("ignores .env files", async () => {
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    expect(names).not.toContain(".env");
  });

  it("ignores lock files (.yaml)", async () => {
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    expect(names).not.toContain("pnpm-lock.yaml");
  });

  it("does not ignore non-lock yaml files like config.yaml", async () => {
    const configFile = path.join(tmpDir, "config.yaml");
    await fs.writeFile(configFile, "port: 3000\ndebug: true");
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    // This test reveals that the current IGNORED glob (**/*.yaml) is too broad:
    // it silently drops valid config files, not just lock files.
    expect(names).toContain("config.yaml");
    await fs.remove(configFile);
  });

  it("returns file content", async () => {
    const docs = await loadFiles(tmpDir);
    const jsDoc = docs.find((d) => path.basename(d.metadata.file) === "index.js");
    expect(jsDoc.content).toBe('console.log("hello")');
  });

  it("returns size in metadata", async () => {
    const docs = await loadFiles(tmpDir);
    docs.forEach((d) => expect(d.metadata.size).toBeGreaterThan(0));
  });

  it("skips files over MAX_FILE_BYTES", async () => {
    const bigFile = path.join(tmpDir, "big.js");
    await fs.writeFile(bigFile, "x".repeat(600_000));
    const docs = await loadFiles(tmpDir);
    const names = docs.map((d) => path.basename(d.metadata.file));
    expect(names).not.toContain("big.js");
    await fs.remove(bigFile);
  });
});
