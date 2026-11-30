// Smoke test: load the Mastra instance, list agents/tools, probe RAG store.
import 'dotenv/config';
import { mastra } from '../src/mastra/index';
import { legislationVector } from '../src/mastra/vector-store';
import { loadConfig } from '../src/mastra/config';

const config = loadConfig();
console.log('config:', JSON.stringify({ ...config, dbUrl: config.dbUrl }, null, 2));

const agents = mastra.listAgents();
console.log('agents:', Object.keys(agents));

const agent = mastra.getAgent('management-agent');
const tools = await agent.listTools();
console.log('tools:', Object.keys(tools).sort().join(', '));

const idx = await legislationVector.listIndexes();
console.log('vector indexes before ingest:', JSON.stringify(idx));

process.exit(0);
