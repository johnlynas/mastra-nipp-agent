import { fileURLToPath } from 'node:url';

export interface AgentConfig {
  /** Ollama OpenAI-compatible Chat Completions endpoint */
  ollamaBaseUrl: string;
  /** Chat model ID (no `ollama/` prefix — added in code) */
  ollamaModel: string;
  /** Portal MCP server Streamable HTTP endpoint */
  portalMcpUrl: string;

  // ── RAG (NI property legislation) ────────────────────────────────
  /** Embedding model ID served by Ollama (no `ollama/` prefix) */
  embeddingModel: string;
  /** Vector dimension of the embedding model (must match the index) */
  embeddingDimensions: number;
  /** Name of the vector index holding legislation chunks */
  ragIndexName: string;
  /** Path to the pre-chunked legislation corpus (JSONL: {text, metadata}) */
  legislationSourcePath: string;
  /** Enable the LLM reranker over retrieved candidates (adds one local-model call per query) */
  rerankerEnabled: boolean;
  /** Final number of chunks returned after reranking */
  rerankerTopK: number;

  // ── Storage ───────────────────────────────────────────────────────
  /** file: URL of the single LibSQL database (agent storage + vector store) */
  dbUrl: string;
}

/**
 * Reads agent configuration from environment variables with defaults.
 * Centralized so every consumer (agent, RAG store, ingest script) gets the
 * same values. Every knob is overridable via .env.
 */
export function loadConfig(): AgentConfig {
  return {
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
    ollamaModel: process.env.OLLAMA_MODEL ?? 'Swift-Qwen3.8-27B-Q4_K_S:latest',
    portalMcpUrl:
      process.env.PORTAL_MCP_URL ?? 'http://localhost:4112/api/mcp/nipp-portal/mcp',

    embeddingModel: process.env.EMBEDDING_MODEL ?? 'nomic-embed-text',
    embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS ?? 768),
    ragIndexName: process.env.RAG_INDEX_NAME ?? 'ni_legislation',
    // `||` (not `??`): dotenv loads a blank LEGISLATION_SOURCE_PATH as '',
    // which must fall through to the bundled corpus.
    legislationSourcePath:
      process.env.LEGISLATION_SOURCE_PATH || legislationSourceFilePath(),
    rerankerEnabled: (process.env.RERANKER_ENABLED ?? 'true') === 'true',
    rerankerTopK: Number(process.env.RERANKER_TOP_K ?? 5),

    dbUrl: process.env.MASTRA_DB_URL ?? `file:${dbFilePath()}`,
  };
}

/**
 * Stable absolute path for the LibSQL database file, resolved from this
 * module's location (project root) — NOT process.cwd(), which differs between
 * `next dev`, `mastra dev` and direct script execution.
 */
export function dbFilePath(): string {
  return fileURLToPath(new URL('../../mastra.db', import.meta.url));
}

/**
 * Stable absolute path for the bundled legislation corpus (data/ at project
 * root) — same module-relative resolution as dbFilePath().
 */
export function legislationSourceFilePath(): string {
  return fileURLToPath(new URL('../../data/ni_legislation_chunks.jsonl', import.meta.url));
}
