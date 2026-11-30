import { LibSQLVector } from '@mastra/libsql';
import { loadConfig } from './config';

const config = loadConfig();

/**
 * Vector store for NI property legislation embeddings (RAG).
 *
 * Shares the same LibSQL file as agent storage (`MASTRA_DB_URL`, default
 * <project root>/mastra.db) — SQLite vector search, zero extra infrastructure.
 * Module-level singleton so Next.js hot-reload doesn't open a pile of
 * duplicate connections (same pattern as mcp/client.ts).
 */
export const legislationVector = new LibSQLVector({
  id: 'legislation-vector',
  url: config.dbUrl,
});

/**
 * Ensure the legislation index exists (idempotent — createIndex is a no-op
 * when the index already exists with the same dimension). Called by the
 * ingest script before upserting; the query tool works without it only if
 * the index has already been created.
 */
export async function ensureLegislationIndex(): Promise<void> {
  await legislationVector.createIndex({
    indexName: config.ragIndexName,
    dimension: config.embeddingDimensions,
    metric: 'cosine',
  });
}
