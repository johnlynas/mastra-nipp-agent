import fs from 'node:fs';

const skill = fs.readFileSync('/Users/johnlynas/dev/mastra-nipp-agent/src/mastra/skills/ni-legislation-rag/SKILL.md', 'utf8');

const questions = `You are an AI agent that has just been given the following playbook document. Answer each question using ONLY the document (no outside knowledge). Number your answers 1-7. Be concise (max 3 sentences each).

${skill}

Questions:
1. What tool do you call for a question about tenancy deposits in NI, and when must you use it?
2. How do you restrict results to one specific Act? Show an example filter.
3. Which fields does each result carry, and which ones must you cite in your answer?
4. A provision you need is longer than one chunk — what should you expect in the results, and what can you do if the part you need isn't returned?
5. The user asks about a law that is NOT among the Acts listed in the corpus map. What do you do?
6. What is the difference between sourceUrl and relatedSources?
7. How do you rebuild the vector index from scratch, and what must you update afterwards?`;

const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 240_000);
try {
  const res = await fetch('http://localhost:11434/v1/chat/completions', {
    method: 'POST',
    signal: controller.signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'Swift-Qwen3.8-27B-Q4_K_S:latest',
      messages: [{ role: 'user', content: questions }],
      temperature: 0,
      max_tokens: 1500,
    }),
  });
  console.error('HTTP', res.status);
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    console.error('NO CONTENT. Response:', JSON.stringify(json).slice(0, 500));
    process.exit(1);
  }
  console.log(content);
} finally {
  clearTimeout(timer);
}
