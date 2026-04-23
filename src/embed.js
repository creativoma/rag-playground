import { OllamaEmbeddings } from "@langchain/ollama";
import { EMBED_MODEL } from "./config.js";

export const embeddings = new OllamaEmbeddings({
  model: EMBED_MODEL,
});
