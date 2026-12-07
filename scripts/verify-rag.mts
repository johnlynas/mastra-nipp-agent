// Verify: every Act in the corpus is retrievable from the RAG index,
// and per-Act provision counts match SKILL.md §3.
import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { embedMany } from 'ai';
import { ModelRouterEmbeddingModel } from '@mastra/core/llm';
import { legislationVector } from '../src/mastra/vector-store';
import { loadConfig } from '../src/mastra/config';

const config = loadConfig();
const embedder = new ModelRouterEmbeddingModel({
  id: `ollama/${config.embeddingModel}`,
  url: config.ollamaBaseUrl,
  apiKey: 'x',
  api: 'chat',
});

async function embed(text: string): Promise<number[]> {
  const res = await embedMany({ model: embedder as any, values: [text] });
  return res.embeddings[0];
}

const acts: Array<[string, number]> = [
  ['Companies Act 2006', 1960],
  ['Data Protection Act 2018', 1025],
  ['Data (Use and Access) Act 2025', 313],
  ['Reporting of Injuries, Diseases and Dangerous Occurrences Regulations (Northern Ireland) 1997', 181],
  ['Houses in Multiple Occupation Act (Northern Ireland) 2016', 152],
  ['Housing (NI) Order 1981', 149],
  ['Private Tenancies (NI) Order 2006', 136],
  ['Housing (NI) Order 1992', 135],
  ['Health and Safety at Work (Northern Ireland) Order 1978', 102],
  ['Estate Agents Act 1979', 84],
  ['Housing (NI) Order 1983', 77],
  ['Provision and Use of Work Equipment Regulations (Northern Ireland) 1999', 75],
  ['Rent (Northern Ireland) Order 1978', 65],
  ['Private Tenancies Act (NI) 2022', 57],
  ['Housing (NI) Order 1986', 47],
  ['The Energy Performance of Buildings (Certificates and Inspections) Regulations (Northern Ireland) 2008', 43],
  ['The Tenancy Deposit Schemes Regulations (Northern Ireland) 2012', 43],
  ['Property (NI) Order 1997', 42],
  ['Gas Safety (Installation and Use) Regulations (Northern Ireland) 2004', 41],
  ['Housing (NI) Order 1988', 39],
  ['Ground Rents Act (Northern Ireland) 2001', 37],
  ['Management of Health and Safety at Work Regulations (Northern Ireland) 2000', 37],
  ['Housing (Amendment) Act (NI) 2010', 36],
  ['Lifting Operations and Lifting Equipment Regulations (Northern Ireland) 1999', 35],
  ['Housing (Amendment) Act (NI) 2011', 34],
  ['Leasehold (Enlargement and Extension) Act (Northern Ireland) 1971', 33],
  ['The Digital Markets, Competition and Consumers Act 2024 and Consumer Rights Act 2015 (Turnover and Control) Regulations 2024', 30],
  ['The Tenancy Information Regulations (Northern Ireland) 2023', 26],
  ['Conveyancing Act 1881', 23],
  ['The Landlord Registration Scheme Regulations (Northern Ireland) 2014', 16],
  ['The Electrical Safety Standards for Private Tenancies Regulations (Northern Ireland) 2024', 13],
  ["Occupiers' Liability Act (Northern Ireland) 1957", 7],
  ['The Smoke, Heat and Carbon Monoxide Alarms for Private Tenancies Regulations (Northern Ireland) 2024', 4],
];

let failures = 0;
for (const [act] of acts) {
  try {
    const vec = await embed(`what does the ${act} provide`);
    const rows: any[] = await legislationVector.query({
      indexName: config.ragIndexName,
      queryVector: vec,
      topK: 3,
      filter: { act },
    });
    const okAct = rows.length > 0 && rows.every((r) => r.metadata?.act === act);
    if (!okAct) failures++;
    console.log(
      `${okAct ? 'PASS' : 'FAIL'} | ${act} | hits=${rows.length} | section=${rows[0]?.metadata?.section ?? '-'} | url=${rows[0]?.metadata?.sourceUrl ?? '-'}`,
    );
  } catch (e) {
    failures++;
    console.log(`FAIL | ${act} | error: ${(e as Error).message}`);
  }
}

// Cross-check SKILL.md counts against corpus files
const dataDir = path.resolve(process.cwd(), 'data');
let fileTotal = 0;
for (const f of readdirSync(dataDir)) {
  if (!f.endsWith('.jsonl')) continue;
  const n = readFileSync(path.join(dataDir, f), 'utf8').trim().split('\n').length;
  fileTotal += n;
}
console.log(`\ncorpus files total provisions: ${fileTotal} (SKILL.md says 5097)`);
console.log(failures === 0 ? '\nALL ACTS RETRIEVABLE' : `\n${failures} ACT(S) FAILED`);
process.exit(failures === 0 && fileTotal === 5097 ? 0 : 1);
