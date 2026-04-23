import { Ollama } from "@langchain/ollama";
import { LLM_MODEL, TOP_K } from "./config.js";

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

export async function ask(store, question) {
  const model = new Ollama({ model: LLM_MODEL });

  let docs;
  try {
    docs = await fetchDocs(store, question, TOP_K);
  } catch (err) {
    throw new Error(`ChromaDB similarity search failed: ${err.message}`, { cause: err });
  }

  console.log("\nCHUNKS USED:");
  docs.forEach((d) =>
    console.log(`  - ${d.metadata.file} (chunk ${d.metadata.chunkIndex ?? "?"})`)
  );

  const context = docs.map((d) => `FILE: ${d.metadata.file}\n${d.pageContent}`).join("\n\n");

  const prompt = `You are a senior developer assistant. Answer the question using the provided context.
Respond in the same language as the question.
Use all relevant information from the context. If something is only partially covered, explain what you found.
Only say you don't know if there is truly no relevant information at all.

CONTEXT:
${context}

QUESTION:
${question}`;

  try {
    return await model.invoke(prompt);
  } catch (err) {
    throw new Error(
      `Failed to invoke Ollama (model: ${LLM_MODEL}): ${err.message}\nIs it running? (ollama serve)`,
      { cause: err }
    );
  }
}
