import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import { MDocument } from '@mastra/rag';
import { embedMany } from 'ai';
import { ModelRouterEmbeddingModel } from '@mastra/core/llm';
import { loadConfig } from './config';
import { legislationVector, ensureLegislationIndex } from './vector-store';

/**
 * NI property-legislation ingestion (RAG) — JSONL stream → chunks → embeddings
 * → LibSQLVector upsert.
 *
 * Input format (one JSON object per line):
 *   { "text": "<Act> — Section/Article <n>: <title>\n<body>",
 *     "metadata": { act, section, sectionTitle?, status, sourceUrl } }
 *
 * Pipeline:
 *   Pass 1 — read valid records (skip repealed/empty stubs), hash normalized body.
 *   Pass 2 — dedup exact matches across Acts: the principal consolidated Order
 *            wins over the amending Act; the loser's URL is kept in metadata.relatedSources.
 *   Pass 3 — drop amending-Act wrapper sections whose text is >70% already
 *            indexed under standalone principal provisions (e.g. "The 2006
 *            Order is amended as follows… insert— 5ZC …").
 *   Pass 4 — chunk each provision (~1000 chars, 150 overlap), prepend the
 *            Act + Section header to continuation chunks so later parts keep
 *            their legal context.
 *   Pass 5 — embed (Ollama) and upsert in batches of 100 with deterministic IDs.
 */

export interface LegislationRecord {
  text: string;
  metadata: {
    act: string;
    section: string;
    sectionTitle?: string;
    status: string;
    sourceUrl: string;
  };
}

/** Consolidated principal Orders take priority over amending Acts. */
const PRINCIPAL_ACTS = new Set([
  'Property (NI) Order 1997',
  'Private Tenancies (NI) Order 2006',
  'Housing (NI) Order 1981',
  'Housing (NI) Order 1983',
  'Housing (NI) Order 1986',
  'Housing (NI) Order 1988',
  'Housing (NI) Order 1992',
  'Conveyancing Act 1881',
]);

/** The "Act — Section/Article N:" header line is not part of the provision body. */
function extractBody(text: string): string {
  return text.split('\n').slice(1).join(' ').trim();
}

function normalizeForHash(body: string): string {
  return body
    .replace(/^[0-9]+[A-Z]*\s*/, '') // leading section number ("5ZC 1")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export interface IngestResult {
  totalLines: number;
  uniqueProvisions: number;
  totalChunks: number;
}

/** Ollama embedder built from the shared config (same endpoint/model as the agent). */
function buildEmbedder(): ModelRouterEmbeddingModel<string> {
  const config = loadConfig();
  return new ModelRouterEmbeddingModel({
    id: `ollama/${config.embeddingModel}`,
    url: config.ollamaBaseUrl,
    apiKey: 'ollama', // placeholder — Ollama ignores it
    api: 'chat',
  });
}

/**
 * Ingest a JSONL stream of legislation records into the vector store.
 * Idempotent: deterministic chunk IDs mean re-running overwrites cleanly.
 */
export async function ingestLegislationStream(inputStream: Readable): Promise<IngestResult> {
  const config = loadConfig();
  await ensureLegislationIndex();

  const rl = readline.createInterface({ input: inputStream, crlfDelay: Infinity });

  // ── Pass 1: read valid records ────────────────────────────────────
  const rawRecords: (LegislationRecord & {
    lineNumber: number;
    body: string;
    normalized: string;
    hash: string;
  })[] = [];

  let lineNumber = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    lineNumber++;
    const record: LegislationRecord = JSON.parse(line);
    const body = extractBody(record.text);
    // Skip repealed/empty stub provisions (e.g. "4. . . . . . . .")
    if (!body || /^[.\s\d]+$/.test(body)) continue;
    const normalized = normalizeForHash(body);
    rawRecords.push({ ...record, lineNumber, body, normalized, hash: sha256(normalized) });
  }

  // ── Pass 2: dedup exact matches (principal Order wins) ────────────
  const uniqueByHash = new Map<
    string,
    (typeof rawRecords)[number] & { relatedSources: string[] }
  >();
  for (const rec of rawRecords) {
    const existing = uniqueByHash.get(rec.hash);
    if (!existing) {
      uniqueByHash.set(rec.hash, { ...rec, relatedSources: [] });
      continue;
    }
    const recIsPrincipal = PRINCIPAL_ACTS.has(rec.metadata.act);
    const existingIsPrincipal = PRINCIPAL_ACTS.has(existing.metadata.act);
    if (recIsPrincipal && !existingIsPrincipal) {
      uniqueByHash.set(rec.hash, {
        ...rec,
        relatedSources: [...existing.relatedSources, existing.metadata.sourceUrl],
      });
    } else {
      existing.relatedSources.push(rec.metadata.sourceUrl);
    }
  }

  // ── Pass 3: drop amending-Act wrappers already covered by principals ─
  const principalBodies = Array.from(uniqueByHash.values())
    .filter((r) => PRINCIPAL_ACTS.has(r.metadata.act) && r.normalized.length > 150)
    .map((r) => r.normalized);

  const deduplicatedRecords = Array.from(uniqueByHash.values()).filter((rec) => {
    if (PRINCIPAL_ACTS.has(rec.metadata.act)) return true;
    const isAmendmentWrapper = /is amended as follows|after article .* insert|for article .* substitute/i.test(
      rec.body,
    );
    if (!isAmendmentWrapper) return true;
    let coveredChars = 0;
    for (const pBody of principalBodies) {
      if (rec.normalized.includes(pBody)) coveredChars += pBody.length;
    }
    // Keep only if >30% is unique (commencement/transitional rules etc.)
    return coveredChars / Math.max(rec.normalized.length, 1) < 0.7;
  });

  console.log(
    `Deduplicated ${rawRecords.length} valid records -> ${deduplicatedRecords.length} unique provisions`,
  );

  // ── Pass 4: chunk & prepare vectors ───────────────────────────────
  const vectorsToUpsert: { id: string; textToEmbed: string; metadata: Record<string, unknown> }[] = [];

  for (const rec of deduplicatedRecords) {
    const { text, metadata, lineNumber: ln, relatedSources } = rec;
    const doc = MDocument.fromText(text);
    let chunks = (await doc.chunk({ strategy: 'recursive', maxSize: 1000, overlap: 150 })).map(
      (d) => d.text,
    );

    // The recursive chunker splits on newlines first, so the header line
    // ("Act — Section/Article N:") becomes a standalone 45-char chunk with no
    // body. Those header-only chunks get embedded and indexed as junk vectors
    // that top searches with empty text. Merge the leading header into chunk 1.
    const headerOnly = (t: string) => t.trimEnd().endsWith(':') && !t.includes('\n');
    if (chunks.length > 1 && headerOnly(chunks[0])) {
      chunks = [`${chunks[0]}\n${chunks[1]}`.slice(0, 1000), ...chunks.slice(2)];
    }

    chunks.forEach((chunkText, chunkIdx) => {
      const header = `${metadata.act} — Section/Article ${metadata.section}`;
      const contextualText = chunkText.startsWith(header)
        ? chunkText
        : `${header} (Part ${chunkIdx + 1}):\n${chunkText}`;

      // lineNumber in the ID: Schedules reuse section numbers ("1", "2", …)
      const uniqueId = `${metadata.act}::sec-${metadata.section}::line-${ln}::chunk-${chunkIdx}`
        .toLowerCase()
        .replace(/[^a-z0-9:_-]+/g, '-');

      vectorsToUpsert.push({
        id: uniqueId,
        textToEmbed: contextualText,
        metadata: {
          text: contextualText, // read by the vector query tool as context
          act: metadata.act,
          section: metadata.section,
          sectionTitle: metadata.sectionTitle || '',
          status: metadata.status,
          sourceUrl: metadata.sourceUrl,
          relatedSources, // amending-Act links (provenance)
          chunkIndex: chunkIdx,
        },
      });
    });
  }

  // ── Pass 5: embed & upsert in batches ─────────────────────────────
  const embedder = buildEmbedder();
  const BATCH_SIZE = 100;
  for (let i = 0; i < vectorsToUpsert.length; i += BATCH_SIZE) {
    const batch = vectorsToUpsert.slice(i, i + BATCH_SIZE);
    const { embeddings } = await embedMany({
      model: embedder,
      values: batch.map((b) => b.textToEmbed),
    });

    await legislationVector.upsert({
      indexName: config.ragIndexName,
      ids: batch.map((b) => b.id),
      vectors: embeddings,
      metadata: batch.map((b) => b.metadata),
    });

    console.log(`Upserted ${Math.min(i + BATCH_SIZE, vectorsToUpsert.length)} / ${vectorsToUpsert.length} chunks`);
  }

  return { totalLines: lineNumber, uniqueProvisions: deduplicatedRecords.length, totalChunks: vectorsToUpsert.length };
}
