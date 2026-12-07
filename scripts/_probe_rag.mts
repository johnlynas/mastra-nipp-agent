import 'dotenv/config';
import { createVectorQueryTool } from '@mastra/rag';
import { loadConfig } from '../src/mastra/config';
import { ModelRouterEmbeddingModel } from '@mastra/core/llm';

const config = loadConfig();
const model = new ModelRouterEmbeddingModel<string>({
  id: `ollama/${config.embeddingModel}`,
  url: config.ollamaBaseUrl,
  apiKey: 'x',
  api: 'chat',
});
const { legislationVector } = await import('../src/mastra/vector-store');

const tool = createVectorQueryTool({
  id: 'legislation',
  description: 'test',
  vectorStore: legislationVector,
  indexName: config.ragIndexName,
  model,
  enableFilter: true,
});

async function q(queryText: string, filter?: unknown) {
  const out = await (tool as any).execute({ queryText, topK: 5, ...(filter !== undefined ? { filter } : {}) }, {});
  const o = typeof out === 'string' ? JSON.parse(out) : out;
  console.log('==', queryText, '| filter:', JSON.stringify(filter));
  for (const s of o.sources ?? []) {
    console.log('   ', s.metadata.act, '| sec', s.metadata.section, '|', s.metadata.sourceUrl);
  }
}

// 1) control: no filter
await q('maximum tenancy deposit a landlord may require');
// 2) JSON-string filter (the contract the schema enforces)
await q('form of notice and information a landlord must give a tenant about the granting of a tenancy', JSON.stringify({ act: 'The Tenancy Information Regulations (Northern Ireland) 2023' }));
process.exit(0);
