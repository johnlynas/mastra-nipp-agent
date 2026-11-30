// Probe: does ModelRouterEmbeddingModel work against Ollama via OpenAICompatibleConfig?
import { ModelRouterEmbeddingModel } from '@mastra/core/llm';

const model = new ModelRouterEmbeddingModel({
  id: 'ollama/nomic-embed-text',
  url: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
  apiKey: 'ollama',
  api: 'chat',
});

const { embeddings } = await model.doEmbed({ values: ['tenant deposit rules in Northern Ireland'] });
console.log('OK dim:', embeddings[0].length);
console.log('first 5:', embeddings.slice(0, 5));
