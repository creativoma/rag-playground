import { config } from "dotenv";
config();

export const CHROMA_URL = process.env.CHROMA_URL ?? "http://localhost:8000";
export const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
export const COLLECTION_NAME = process.env.COLLECTION_NAME ?? "codebase";
export const EMBED_MODEL = process.env.EMBED_MODEL ?? "nomic-embed-text";
export const LLM_MODEL = process.env.LLM_MODEL ?? "mistral";
export const CHUNK_SIZE = Number(process.env.CHUNK_SIZE ?? 800);
export const CHUNK_OVERLAP = Number(process.env.CHUNK_OVERLAP ?? 120);
export const TOP_K = Number(process.env.TOP_K ?? 5);
export const TEMPERATURE = Number(process.env.TEMPERATURE ?? 0.2);
export const MAX_FILE_BYTES = 500_000;
