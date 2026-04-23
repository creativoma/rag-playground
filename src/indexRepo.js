import { loadFiles } from "./loadFiles.js";
import { chunkText } from "./chunk.js";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChromaClient } from "chromadb";
import { embeddings } from "./embed.js";
import { CHROMA_URL, COLLECTION_NAME } from "./config.js";

function parseChromaUrl(url) {
  const { protocol, hostname, port } = new URL(url);
  return {
    ssl: protocol === "https:",
    host: hostname,
    port: port ? Number(port) : protocol === "https:" ? 443 : 8000,
  };
}

export async function indexRepo() {
  const docs = await loadFiles("./");
  console.log(`Indexing ${docs.length} files...`);

  const texts = [];
  const metadatas = [];

  for (const doc of docs) {
    const chunks = chunkText(doc.content);
    for (const { text, chunkIndex } of chunks) {
      texts.push(text);
      metadatas.push({ ...doc.metadata, chunkIndex });
    }
  }

  const client = new ChromaClient(parseChromaUrl(CHROMA_URL));

  // clear previous collection to avoid duplicates
  try {
    await client.deleteCollection({ name: COLLECTION_NAME });
  } catch {
    // collection did not exist yet
  }

  try {
    const store = await Chroma.fromTexts(texts, metadatas, embeddings, {
      collectionName: COLLECTION_NAME,
      index: client,
    });
    console.log(`Indexed: ${texts.length} chunks from ${docs.length} files`);
    return store;
  } catch (err) {
    throw new Error(
      `Failed to index into ChromaDB (${CHROMA_URL}): ${err.message}\nIs it running? (docker run -p 8000:8000 chromadb/chroma)`,
      { cause: err }
    );
  }
}
