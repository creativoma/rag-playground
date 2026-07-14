import { LLM_MODEL, TOP_K, OLLAMA_URL, TEMPERATURE } from "./config.js";

function extractFileHint(question) {
  const withExt = question.match(/[\w.-]+\.\w{1,5}/);
  if (withExt) return withExt[0].toLowerCase();
  const bare = question.match(/\b(readme|makefile|dockerfile|gitignore|license|changelog)\b/i);
  if (bare) return bare[0].toLowerCase();
  // camelCase/PascalCase identifier → likely a module or function name, map to filename
  const camel = question.match(/\b([a-zA-Z][a-z]+(?:[A-Z][a-zA-Z]+)+)\b/);
  if (camel) return camel[1]; // preserve case so path $contains matches e.g. "loadFiles.js"
  return null;
}

// Calls Ollama's native /api/generate directly (instead of the LangChain wrapper) because
// it's the only way to get token counts and timing back — invoke() discards that metadata.
async function generate(modelName, prompt) {
  const start = Date.now();
  let res;
  try {
    res = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelName,
        prompt,
        stream: false,
        options: { temperature: TEMPERATURE },
      }),
    });
  } catch (err) {
    throw new Error(
      `Failed to invoke Ollama (model: ${modelName}): ${err.message}\nIs it running? (ollama serve)`,
      { cause: err }
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Failed to invoke Ollama (model: ${modelName}): ${res.status} ${body}`);
  }

  const data = await res.json();
  const elapsedMs = Date.now() - start;
  const tokensPerSecond =
    data.eval_count && data.eval_duration
      ? +(data.eval_count / (data.eval_duration / 1e9)).toFixed(1)
      : null;

  return {
    answer: data.response,
    stats: {
      elapsedMs,
      promptTokens: data.prompt_eval_count ?? null,
      completionTokens: data.eval_count ?? null,
      tokensPerSecond,
    },
  };
}

// If the question names a file or module, pull extra candidates and re-rank so matching
// files surface first — avoids depending on Chroma's $contains filter support.
async function fetchDocs(store, question, topK) {
  const hint = extractFileHint(question);
  if (!hint) return store.similaritySearch(question, topK);

  const candidates = await store.similaritySearch(question, topK * 4);
  const hintLower = hint.toLowerCase();
  const fromFile = candidates.filter((d) => d.metadata.file?.toLowerCase().includes(hintLower));
  const rest = candidates.filter((d) => !d.metadata.file?.toLowerCase().includes(hintLower));
  return [...fromFile, ...rest].slice(0, topK);
}

export async function ask(store, question, modelName = LLM_MODEL) {
  let docs;
  try {
    docs = await fetchDocs(store, question, TOP_K);
  } catch (err) {
    throw new Error(`ChromaDB similarity search failed: ${err.message}`, { cause: err });
  }

  const chunks = docs.map((d) => ({
    file: d.metadata.file,
    chunkIndex: d.metadata.chunkIndex ?? null,
  }));

  const context = docs.map((d) => `FILE: ${d.metadata.file}\n${d.pageContent}`).join("\n\n");

  const prompt = `You are a senior developer assistant. Answer the question using the provided context.
IMPORTANT: Write your entire answer in the same language the question is written in, regardless of the language used in the context below.
Use all relevant information from the context. If something is only partially covered, explain what you found.
Only say you don't know if there is truly no relevant information at all.

CONTEXT:
${context}

QUESTION:
${question}

Remember: reply in the same language as the question above.`;

  const { answer, stats } = await generate(modelName, prompt);
  return { answer, chunks, stats };
}
