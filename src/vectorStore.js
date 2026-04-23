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

export async function createStore() {
  try {
    const client = new ChromaClient(parseChromaUrl(CHROMA_URL));
    return await Chroma.fromExistingCollection(embeddings, {
      collectionName: COLLECTION_NAME,
      index: client,
    });
  } catch {
    throw new Error(
      `Could not connect to ChromaDB at ${CHROMA_URL}. Is it running? (docker run -p 8000:8000 chromadb/chroma)`
    );
  }
}
