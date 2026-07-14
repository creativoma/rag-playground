import express from "express";
import { createStore } from "./vectorStore.js";
import { ask } from "./ask.js";
import { OLLAMA_URL, EMBED_MODEL } from "./config.js";

let store = await createStore();

const app = express();
app.use(express.json());

// Re-running `pnpm run index` deletes and recreates the Chroma collection, which orphans
// the collection handle a running server connected to at startup. Reconnect once on that
// specific failure instead of forcing a manual server restart after every reindex.
async function askWithReconnect(question, model) {
  try {
    return await ask(store, question, model);
  } catch (err) {
    if (!/could not be found/i.test(err.message)) throw err;
    store = await createStore();
    return await ask(store, question, model);
  }
}

app.post("/api/ask", async (req, res) => {
  const question = req.body?.question?.trim();
  const model = req.body?.model?.trim() || undefined;
  if (!question) {
    res.status(400).json({ error: "question is required" });
    return;
  }

  try {
    const { answer, chunks, stats } = await askWithReconnect(question, model);
    res.json({ answer, chunks, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Embedding-only models (e.g. nomic-embed-text) show up in `ollama list` but return a 400
// from /api/generate, so they're filtered out of the chat model picker.
function isEmbeddingModel(model) {
  const base = model.name.split(":")[0];
  return base === EMBED_MODEL.split(":")[0] || model.details?.family === "bert";
}

app.get("/api/models", async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) throw new Error(`Ollama responded with ${response.status}`);
    const data = await response.json();
    const models = (data.models ?? []).filter((m) => !isEmbeddingModel(m)).map((m) => m.name);
    res.json({ models });
  } catch (err) {
    res.status(500).json({ error: `Failed to list Ollama models: ${err.message}` });
  }
});

const PORT = process.env.SERVER_PORT ?? 3001;
app.listen(PORT, () => {
  console.log(`RAG API listening on http://localhost:${PORT}`);
});
