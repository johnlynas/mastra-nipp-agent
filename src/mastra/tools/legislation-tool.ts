import { createVectorQueryTool, MastraAgentRelevanceScorer } from '@mastra/rag';
import { ModelRouterEmbeddingModel } from '@mastra/core/llm';
import type { MastraLanguageModel } from '@mastra/core/agent';
import { loadConfig } from '../config';
import { legislationVector } from '../vector-store';

const config = loadConfig();

/**
 * `legislation` RAG tool — semantic search over the NI property-legislation
 * vector index (LibSQL, cosine).
 *
 * Two-stage retrieval: LibSQL fetches a wider candidate pool by vector
 * similarity, and (when RERANKER_ENABLED=true) an LLM relevance scorer on the
 * same local Ollama model re-scores each candidate against the exact question,
 * so overlapping provisions (e.g. 2006 Order vs 2022 Act copies of Article 5ZC)
 * are disambiguated before the top-K reaches the agent.
 *
 * Every result carries metadata: act, section, sectionTitle, status, sourceUrl
 * (legislation.gov.uk) and relatedSources (amending-Act links). The agent is
 * instructed to cite these verbatim — the chat UI also renders them as
 * clickable citation badges from the tool output.
 */

function buildEmbedder(): ModelRouterEmbeddingModel<string> {
  return new ModelRouterEmbeddingModel({
    id: `ollama/${config.embeddingModel}`,
    url: config.ollamaBaseUrl,
    apiKey: 'ollama', // placeholder — Ollama ignores it
    api: 'chat',
  });
}

function buildChatModel(): MastraLanguageModel {
  return {
    id: `ollama/${config.ollamaModel}`,
    url: config.ollamaBaseUrl,
    apiKey: 'ollama', // placeholder — Ollama ignores it
    api: 'chat',
  } as unknown as MastraLanguageModel;
}

export const legislationTool = createVectorQueryTool({
  id: 'legislation',
  description:
    'Search Northern Ireland property and housing legislation (Property (NI) Order 1997, Private Tenancies (NI) Order 2006, Private Tenancies Act (NI) 2022, Housing (NI) Orders 1981/1983/1986/1988/1992, Housing (Amendment) Acts 2010/2011, Conveyancing Act 1881, Companies Act 2006, Rent (NI) Order 1978). ' +
    'Use for ANY question about tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold enfranchisement, housing associations, property law in Northern Ireland, or UK company law (directors\' duties, shares, meetings, accounts — the Companies Act 2006 extends to NI). ' +
    'Pass the legal question as queryText. Optional filter: a JSON object of exact metadata matches, e.g. {"act": "Private Tenancies (NI) Order 2006"} or {"act": "...", "section": "5ZC"}. ' +
    'Results include act, section, statutory text and the legislation.gov.uk sourceUrl — cite them in your answer.',
  vectorStore: legislationVector,
  indexName: config.ragIndexName,
  model: buildEmbedder(),
  enableFilter: true,
  ...(config.rerankerEnabled
    ? {
        reranker: {
          model: new MastraAgentRelevanceScorer('ni-legislation-reranker', buildChatModel()),
          options: {
            topK: config.rerankerTopK,
            weights: { semantic: 0.5, vector: 0.3, position: 0.2 },
          },
        },
      }
    : {}),
});
