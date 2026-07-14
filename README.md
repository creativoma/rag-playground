# RAG Playground

[![CI](https://github.com/creativoma/rag-playground/actions/workflows/ci.yml/badge.svg)](https://github.com/creativoma/rag-playground/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org)

A local RAG (Retrieval-Augmented Generation) system that lets you ask questions about any codebase using entirely local models — no OpenAI, no cloud, no data leaving your machine.

```
Your code → chunks → embeddings → ChromaDB → semantic search → Ollama LLM → answer
```

---

## Prerequisites

| Tool                         | Purpose         | Install                    |
| ---------------------------- | --------------- | -------------------------- |
| [Ollama](https://ollama.com) | Runs local LLMs | `brew install ollama`      |
| Docker daemon                | Runs ChromaDB   | Docker Desktop or `colima` |
| Node.js 22+                  | Runtime         | nodejs.org                 |
| pnpm                         | Package manager | `npm i -g pnpm`            |

> **Tip:** [Colima](https://github.com/abiosoft/colima) is a lighter alternative to Docker Desktop that doesn't hang on macOS after sleep: `brew install colima && colima start`

---

## Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start ChromaDB

```bash
docker run -p 8000:8000 chromadb/chroma
```

### 3. Pull Ollama models

```bash
ollama pull mistral           # LLM for answering questions
ollama pull nomic-embed-text  # embedding model
```

### 4. Configure (optional)

```bash
cp .env.example .env
```

Edit `.env` to change models, ports, or chunk settings. The defaults work out of the box.

---

## Usage

### Index your repo

Point it at any directory — by default it indexes the current one.

```bash
pnpm run index
```

```
Indexing 12 files...
Indexed: 47 chunks from 12 files
```

### Ask a question (single shot)

```bash
pnpm run ask "what does loadFiles do?"
pnpm run ask "how is chunking implemented?"
pnpm run ask "where is the ChromaDB connection configured?"
```

```
CHUNKS USED:
  - src/loadFiles.js (chunk 0)
  - src/indexRepo.js (chunk 1)

ANSWER:
 loadFiles reads all source files from a directory using glob...
```

### Ask questions (interactive mode)

Run without arguments to enter a REPL-style loop:

```bash
pnpm run ask
```

```
Interactive mode. Type "exit" to quit.

Question: how does chunking work?
...
Question: exit
```

### Development (file watching)

```bash
pnpm run dev
```

### Web UI (compare two models side by side)

Start the API server:

```bash
pnpm run server
```

In another terminal, start the UI:

```bash
cd web
pnpm install
pnpm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). The UI shows two columns, each
with its own model picker (populated from `ollama list`, minus embedding-only models). Ask a
question once and it's sent to both models in parallel, so you can compare answers, response
time, and tokens/sec side by side.

---

## Configuration

All settings are controlled via environment variables. Copy `.env.example` to `.env` to override defaults.

| Variable          | Default                  | Description                                                        |
| ----------------- | ------------------------ | ------------------------------------------------------------------ |
| `CHROMA_URL`      | `http://localhost:8000`  | ChromaDB endpoint                                                  |
| `OLLAMA_URL`      | `http://localhost:11434` | Ollama endpoint                                                    |
| `COLLECTION_NAME` | `codebase`               | ChromaDB collection name                                           |
| `LLM_MODEL`       | `mistral`                | Ollama model for answers                                           |
| `EMBED_MODEL`     | `nomic-embed-text`       | Ollama model for embeddings                                        |
| `CHUNK_SIZE`      | `800`                    | Max characters per chunk                                           |
| `CHUNK_OVERLAP`   | `120`                    | Overlap between chunks (in chars)                                  |
| `TOP_K`           | `5`                      | Number of chunks retrieved per query                               |
| `TEMPERATURE`     | `0.2`                    | LLM sampling temperature (low = more consistent, grounded answers) |
| `SERVER_PORT`     | `3001`                   | Port for the API server (`pnpm run server`)                        |

To use a different LLM (e.g. llama3, codellama):

```bash
ollama pull llama3
LLM_MODEL=llama3 pnpm run ask "..."
```

---

## Project structure

```
rag-playground/
├── src/
│   ├── config.js       # all settings, reads from .env
│   ├── loadFiles.js    # reads source files from disk
│   ├── chunk.js        # splits text into overlapping chunks
│   ├── embed.js        # Ollama embeddings instance
│   ├── vectorStore.js  # connects to an existing ChromaDB collection
│   ├── indexRepo.js    # full indexing pipeline
│   ├── ask.js          # retrieval + LLM call (accepts a model override, returns timing/token stats)
│   ├── cli.js          # CLI entry point (single question or interactive)
│   └── server.js       # Express API (/api/ask, /api/models) used by the web UI
├── web/                # Vite web UI — compare two models side by side
│   ├── index.html
│   └── src/
│       ├── main.js     # fetches /api/models and /api/ask, renders markdown answers
│       └── style.css
├── tests/
│   ├── chunk.test.js
│   └── loadFiles.test.js
├── index.js            # runs indexRepo()
├── .env.example        # config template
├── LICENSE
└── package.json
```

---

## How it works

**Indexing** (`pnpm run index`):

1. Scans the repo for `.js .ts .jsx .tsx .md .json .py .go .rs .css .html` files
2. Skips files over 500 KB, lock files, `.env*`, yaml, and build directories
3. Splits each file into overlapping line-aware chunks
4. Generates an embedding vector for each chunk via Ollama
5. Stores chunks + embeddings + metadata in ChromaDB (clears previous index first, so no duplicates)

**Querying** (`pnpm run ask`, or the web UI):

1. Embeds your question using the same model
2. Searches ChromaDB for the `TOP_K` most semantically similar chunks
3. Builds a prompt with those chunks as context (instructing the model to answer in the
   same language as the question)
4. Calls Ollama's `/api/generate` directly (not through LangChain) so it can return the
   answer plus response time, prompt/completion token counts, and tokens/sec
5. The web UI can send the same question to two different local models at once and show
   both answers, their sources, and their stats side by side

---

## Known limitations

- No conversational memory across questions
- No AST-aware chunking (splits by lines, not by function/class boundaries)
- No reranking of retrieved chunks
- No streaming output
- Indexes files in the current working directory only

---

## Ideas for next steps

- **AST chunking** — split by function/class using a parser (e.g. `tree-sitter`) for more meaningful chunks
- **Reranking** — score retrieved chunks before sending to the LLM
- **Conversation memory** — keep a message history for follow-up questions
- **Token streaming** — stream the LLM response token by token
- **Multi-repo** — index multiple repos into separate collections and switch between them

---

## License

[MIT](LICENSE)
