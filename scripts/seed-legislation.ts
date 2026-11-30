/**
 * CLI seed script for the NI legislation RAG index.
 *
 * Usage:
 *   npm run seed:law [path/to/corpus.jsonl]
 *
 * Defaults to LEGISLATION_SOURCE_PATH from .env (the pre-chunked corpus).
 * Idempotent — deterministic chunk IDs mean re-running overwrites cleanly.
 * To force a clean rebuild, pass --rebuild to delete the index first.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { ingestLegislationStream } from '../src/mastra/ingest-legislation';
import { legislationVector } from '../src/mastra/vector-store';
import { loadConfig } from '../src/mastra/config';

async function main() {
  const args = process.argv.slice(2);
  const rebuild = args.includes('--rebuild');
  const inputArg = args.find((a) => !a.startsWith('--')) ?? loadConfig().legislationSourcePath;
  const filePath = path.resolve(process.cwd(), inputArg);

  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const config = loadConfig();
  if (rebuild) {
    console.log(`Deleting existing index '${config.ragIndexName}'...`);
    await legislationVector.deleteIndex({ indexName: config.ragIndexName }).catch(() => {});
  }

  console.log(`Seeding vectors from ${filePath}...`);
  const stream = fs.createReadStream(filePath, { encoding: 'utf-8' });
  const result = await ingestLegislationStream(stream);

  console.log(
    `Done! Processed ${result.totalLines} lines -> ${result.uniqueProvisions} unique provisions -> ${result.totalChunks} chunks.`,
  );
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
