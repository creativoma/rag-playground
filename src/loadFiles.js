import fs from "fs-extra";
import path from "path";
import { glob } from "glob";
import { MAX_FILE_BYTES } from "./config.js";

const EXTENSIONS = [
  ".js",
  ".ts",
  ".jsx",
  ".tsx",
  ".md",
  ".json",
  ".py",
  ".go",
  ".rs",
  ".css",
  ".html",
  ".yaml",
  ".yml",
];

const IGNORED = [
  "**/node_modules/**",
  "**/.git/**",
  "**/*.lock",
  "**/.env*",
  "**/*-lock.yaml",
  "**/*-lock.yml",
  "**/pnpm-workspace.yaml",
  "**/dist/**",
  "**/build/**",
];

export async function loadFiles(dir) {
  const files = await glob(`${dir}/**/*`, {
    ignore: IGNORED,
    nodir: true,
  });

  const docs = [];

  for (const file of files) {
    const ext = path.extname(file);
    if (!EXTENSIONS.includes(ext)) continue;

    let stat;
    try {
      stat = await fs.stat(file);
    } catch {
      continue;
    }

    if (stat.size > MAX_FILE_BYTES) {
      console.warn(`⚠  Skipping ${file} (${(stat.size / 1024).toFixed(0)} KB exceeds limit)`);
      continue;
    }

    try {
      const content = await fs.readFile(file, "utf-8");
      docs.push({ content, metadata: { file, size: stat.size } });
    } catch {
      console.warn(`⚠  Could not read ${file}`);
    }
  }

  return docs;
}
