# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-04-23

### Added

- Initial release
- `loadFiles` — glob-based file loader with extension filtering and 500 KB size guard
- `chunkText` — line-aware text splitter with configurable size and overlap
- `indexRepo` — full indexing pipeline: load → chunk → embed → store in ChromaDB
- `ask` — similarity search + prompt construction + Ollama LLM call
- CLI with single-shot and interactive (REPL) modes
- Environment-based configuration via `.env` with sensible defaults
- Vitest test suite for `chunkText` and `loadFiles`
- ESLint + Prettier setup
- GitHub Actions CI (lint, format check, tests)
