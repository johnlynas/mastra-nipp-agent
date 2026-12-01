# NI Legislation RAG Skill — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task. Author the doc content via the doc-coauthoring workflow (context already gathered; Stage 2 section curation + Stage 3 reader testing apply).

**Goal:** Create an in-repo Mastra skill (`src/mastra/skills/ni-legislation-rag/SKILL.md`) that teaches the management agent how to use the `legislation` RAG tool well — query phrasing, filters, citation rules, corpus map, and edge cases — and wire it into the agent's `skills` array.

**Architecture:** Mirrors the existing `nipp-portal` skill pattern: a single SKILL.md (YAGNI — no `references/` split unless it grows past ~150 lines) loaded by Mastra via `skills: ['./src/mastra/skills/ni-legislation-rag']`. The skill is documentation for the LLM agent, not code; validation is reader testing with a fresh context-free subagent (doc-coauthoring Stage 3).

**Tech Stack:** Mastra skills (SKILL.md on disk), doc-coauthoring workflow, vitest/typecheck/build gates unchanged.

---

## Current context (gathered — doc-coauthoring Stage 1 is DONE)

Everything below was read from the repo; the implementer needs nothing else.

### The RAG system
- **Tool:** `legislation` — built with `createVectorQueryTool` in `src/mastra/tools/legislation-tool.ts:43`. Exposed via `domainTools` (`src/mastra/tools/index.ts:57`).
- **Parameters:** `queryText` (the legal question), optional `filter` (JSON object of exact metadata matches, e.g. `{"act": "Private Tenancies (NI) Order 2006"}` or `{"act": "...", "section": "5ZC"}`).
- **Result shape:** each result carries `metadata`: `text` (the statutory chunk text — this is the context field), `act`, `section`, `sectionTitle`, `status`, `sourceUrl` (legislation.gov.uk), `relatedSources` (amending-Act URLs, provenance), `chunkIndex`.
- **Retrieval:** LibSQL vector index (`ni_legislation`, cosine, 768-dim) + Ollama embeddings (`nomic-embed-text`). Two-stage: wide candidate pool → optional LLM reranker (`MastraAgentRelevanceScorer`, on by default, `RERANKER_TOP_K=5`, weights semantic .5 / vector .3 / position .2). Reranker exists specifically to disambiguate overlapping provisions (e.g. 2006 Order vs 2022 Act copies of Article 5ZC).
- **Chunking:** ~1000 chars, 150 overlap; continuation chunks get the header `"<Act> — Section/Article <n>"` prepended as "(Part N)". Schedules reuse section numbers ("1", "2", …), which is why chunk IDs embed the source line number.
- **Config knobs** (`src/mastra/config.ts`): `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `RAG_INDEX_NAME`, `LEGISLATION_SOURCE_PATH`, `RERANKER_ENABLED`, `RERANKER_TOP_K`, `MASTRA_DB_URL`.
- **Ingest:** `npm run seed:law [path]` → `scripts/seed-legislation.ts` → 5-pass pipeline in `src/mastra/ingest-legislation.ts` (read valid records → dedup exact matches with principal-Order priority → drop amending-Act wrappers >70% covered by principals → chunk → embed + upsert, deterministic IDs, idempotent; `--rebuild` deletes the index first).
- **Corpus:** `data/ni_legislation_chunks.jsonl` — 775 provisions, ALL status `InForce`.

### Corpus map (verified counts, 2026-12-01)
| Provisions | Act |
|---:|---|
| 149 | Housing (NI) Order 1981 |
| 136 | Private Tenancies (NI) Order 2006 |
| 135 | Housing (NI) Order 1992 |
| 77 | Housing (NI) Order 1983 |
| 57 | Private Tenancies Act (NI) 2022 |
| 47 | Housing (NI) Order 1986 |
| 42 | Property (NI) Order 1997 |
| 39 | Housing (NI) Order 1988 |
| 36 | Housing (Amendment) Act (NI) 2010 |
| 34 | Housing (Amendment) Act (NI) 2011 |
| 23 | Conveyancing Act 1881 |

### Existing patterns to mirror
- `src/mastra/skills/nipp-portal/SKILL.md` — frontmatter (`name`, `description` with trigger phrasing), numbered sections, "at a glance" table, few-shot examples, edge-cases section. Loaded via `skills: ['./src/mastra/skills/nipp-portal']` in `src/mastra/agents/management-agent.ts:68`.
- The agent's `INSTRUCTIONS` already has a short "## Answering legal questions" block (`management-agent.ts:29-34`) — the skill must go DEEPER (query craft, corpus map, edge cases) without contradicting it; keep both consistent.

### Open questions (answer during Stage 2 curation if user wants; defaults below are safe)
1. Should the skill include ops content (reseed commands, env vars)? **Default: yes, as a short final "Maintainer notes" section** — it's in-repo and helps future agents/maintainers.
2. Split into `references/corpus-map.md`? **Default: no — single file; the corpus table is 11 lines.**

---

## Proposed approach

Follow doc-coauthoring Stage 2 (section-by-section, user cures each) then Stage 3 (reader test). The section outline below is the agreed structure; tasks draft it in order. If the user prefers freeform, Tasks 2–8 collapse into one drafting task.

### Agreed SKILL.md structure
1. **Frontmatter** — `name: ni-legislation-rag`, `description` with explicit trigger phrasing ("Use when answering ANY question about NI property/housing law…").
2. **§1 What this is & when to use it** — the `legislation` tool, vector search over 775 in-force NI provisions; ALWAYS call before answering legal questions (never from memory).
3. **§2 Tool contract** — parameters (`queryText`, `filter` JSON shape with valid keys: `act`, `section`, `sectionTitle`, `status`), result metadata fields and what each means.
4. **§3 Corpus map** — the 10-act table above + one-line coverage note (tenant/landlord rights, deposits, notice to quit, fitness certificates, rent control, leasehold, housing associations).
5. **§4 Query craft** — phrase as precise legal questions; when user names an Act → use `filter`; multi-part questions → multiple calls; what NOT to do (don't stuff 3 topics in one queryText).
6. **§5 Retrieval behavior the agent must know** — chunks are ~1000-char slices with "(Part N)" headers; overlapping provisions across Acts disambiguated by reranker; `relatedSources` = amending-Act provenance; schedules reuse section numbers so filter by act+section, not section alone.
7. **§6 Citation rules** — cite Act + Article/Section + sourceUrl verbatim from metadata; mention relatedSources when present; rely strictly on retrieved text; if nothing relevant returned, say so — never invent sections.
8. **§7 Few-shot examples** — 3 worked queries (deposit question with no filter; exact-act+section filter; multi-call compound question).
9. **§8 Edge cases & fallbacks** — empty results (state the query + filters used), partial/ambiguous matches, `status` field (all InForce today, but check it), questions outside the 10 acts (say out-of-corpus, don't guess).
10. **§9 Maintainer notes** — `npm run seed:law`, `--rebuild`, env vars from config.ts, corpus file path.

---

## Tasks

### Task 1: Scaffold skill directory + frontmatter
**Objective:** Create the skill file skeleton so later tasks only fill sections.

**Files:**
- Create: `src/mastra/skills/ni-legislation-rag/SKILL.md`

**Step 1:** Write the file with frontmatter and all section headers as placeholders:

```markdown
---
name: ni-legislation-rag
description: Use when answering ANY question about Northern Ireland property, housing or tenancy law — tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold enfranchisement, housing associations. Drives the `legislation` RAG tool.
---

# NI Legislation RAG Playbook

## 1. What this is & when to use it
[To be written]

## 2. Tool contract
[To be written]

## 3. Corpus map
[To be written]

## 4. Query craft
[To be written]

## 5. Retrieval behavior you must know
[To be written]

## 6. Citation rules
[To be written]

## 7. Few-shot examples
[To be written]

## 8. Edge cases & fallbacks
[To be written]

## 9. Maintainer notes
[To be written]
```

**Step 2: Verify** — `read_file src/mastra/skills/ni-legislation-rag/SKILL.md` shows the scaffold. (No tests apply to docs.)

**Step 3: Commit**
```bash
git add src/mastra/skills/ni-legislation-rag/SKILL.md
git commit -m "docs(skill): scaffold ni-legislation-rag skill"
```

### Task 2: Draft §1–§2 (what/when + tool contract)
**Objective:** Agent knows the trigger condition and the exact tool parameter/result shapes.

**Files:** Modify `src/mastra/skills/ni-legislation-rag/SKILL.md` (§1, §2 placeholders)

**Step 1:** Replace both placeholders. Content requirements (copy facts from "Current context" above — do not re-derive):
- §1: the tool is `legislation`; vector search over 775 in-force NI provisions; ALWAYS call it before answering legal questions; never answer law from memory.
- §2: table of parameters (`queryText` required, string, "the precise legal question"; `filter` optional, JSON object, exact metadata matches) + valid filter keys with example values; list every result metadata field with a one-line meaning each (`text`, `act`, `section`, `sectionTitle`, `status`, `sourceUrl`, `relatedSources`, `chunkIndex`).

**Step 2: Verify** — read the file; confirm no `[To be written]` remains in §1–§2 and every metadata field from `legislation-tool.ts` / `ingest-legislation.ts:196-205` appears.

**Step 3: Commit** — `git commit -am "docs(skill): RAG tool contract + trigger section"`

### Task 3: Draft §3 (corpus map)
**Objective:** Agent knows exactly which Acts exist and their relative size.

**Files:** Modify `src/mastra/skills/ni-legislation-rag/SKILL.md` (§3)

**Step 1:** Paste the 10-act table from "Current context" verbatim, plus one sentence: all provisions are status `InForce`; coverage spans tenant/landlord rights, deposits, notice to quit, fitness certificates, rent control, leasehold, housing associations.

**Step 2: Verify** — table has exactly 10 rows; counts sum to 775 (149+136+135+77+57+47+42+39+36+34+23).

**Step 3: Commit** — `git commit -am "docs(skill): legislation corpus map"`

### Task 4: Draft §4–§5 (query craft + retrieval behavior)
**Objective:** Agent phrases queries well and understands chunking/dedup/rerank artifacts.

**Files:** Modify `src/mastra/skills/ni-legislation-rag/SKILL.md` (§4, §5)

**Step 1:** Replace placeholders:
- §4: phrase `queryText` as a precise legal question; user names an Act → add `filter` (e.g. `{"act": "Private Tenancies (NI) Order 2006"}`); compound questions → one call per sub-question, then synthesize; don't pack multiple topics into one queryText.
- §5: chunks ≈1000 chars with "(Part N)" headers on continuations — a provision may span several results; overlapping provisions exist across Acts (2006 Order vs 2022 Act copies) and the reranker disambiguates — prefer the result whose `act` matches what the user asked about, and check `relatedSources`; Schedules reuse section numbers ("1", "2"), so filter with act+section together, never section alone.

**Step 2: Verify** — read §4–§5; confirm the three retrieval gotchas (chunk spans, cross-Act overlap, schedule section-number reuse) are each stated explicitly.

**Step 3: Commit** — `git commit -am "docs(skill): query craft + retrieval behavior"`

### Task 5: Draft §6–§7 (citations + few-shot examples)
**Objective:** Agent cites verbatim and has worked examples to imitate.

**Files:** Modify `src/mastra/skills/ni-legislation-rag/SKILL.md` (§6, §7)

**Step 1:** Replace placeholders:
- §6: cite Act + Article/Section + `sourceUrl` verbatim from result metadata; mention `relatedSources` when present; rely strictly on retrieved statutory text — if search returns nothing relevant, say so; label practical guidance beyond the statutory text as general guidance, not law. (Must stay consistent with `management-agent.ts:29-34`.)
- §7: three worked examples mirroring nipp-portal's few-shot style:
  - A. No filter: "How much can a landlord charge for a tenancy deposit?" → `legislation { queryText: "maximum tenancy deposit a landlord may require from a tenant" }` → cite Art + sourceUrl, summarize the limit.
  - B. Filtered: user names the Act → `legislation { queryText: "...", filter: {"act": "Private Tenancies (NI) Order 2006"} }`.
  - C. Compound: "deposit rules AND notice to quit under the 2006 Order" → two calls, synthesize with both citations.

**Step 2: Verify** — each example shows the exact tool call shape and the expected citation behavior; no invented section numbers (examples must not quote specific statutory text that wasn't retrieved).

**Step 3: Commit** — `git commit -am "docs(skill): citation rules + few-shot examples"`

### Task 6: Draft §8–§9 (edge cases + maintainer notes)
**Objective:** Agent handles empty/ambiguous results; maintainers can reseed.

**Files:** Modify `src/mastra/skills/ni-legislation-rag/SKILL.md` (§8, §9)

**Step 1:** Replace placeholders:
- §8: empty result → state the exact queryText + filters used and say the provision isn't in the corpus (don't retry with shuffled words more than once, don't guess); ambiguous matches → present candidates with act+section and ask which applies; question outside the 10 Acts → say out-of-corpus explicitly.
- §9: `npm run seed:law [path]` (defaults to `data/ni_legislation_chunks.jsonl`), `--rebuild` for clean index, idempotent deterministic IDs; env vars: `RAG_INDEX_NAME`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `RERANKER_ENABLED`, `RERANKER_TOP_K`, `MASTRA_DB_URL` (see `src/mastra/config.ts`).

**Step 2: Verify** — read the whole file top-to-bottom; all `[To be written]` gone.

**Step 3: Commit** — `git commit -am "docs(skill): edge cases + maintainer notes"`

### Task 7: Wire skill into management-agent
**Objective:** The agent actually loads the new skill.

**Files:**
- Modify: `src/mastra/agents/management-agent.ts:68`

**Step 1:** Change the skills array:
```ts
skills: ['./src/mastra/skills/nipp-portal', './src/mastra/skills/ni-legislation-rag'],
```

**Step 2: Verify** — Run: `npm run typecheck` → expected: clean. Run: `npm run build` → expected: success (skill path is resolved at agent init; a bad path would surface here).

**Step 3: Commit** — `git commit -am "feat(agent): load ni-legislation-rag skill"`

### Task 8: Reader test (doc-coauthoring Stage 3)
**Objective:** Prove the skill works for a context-free reader.

**Files:** none (validation only)

**Step 1:** Predict reader questions — dispatch a fresh subagent (`delegate_task`) with ONLY the SKILL.md content (no repo access, no conversation context) and ask it:
1. What tool do I call for a question about tenancy deposits in NI?
2. How do I restrict results to one specific Act?
3. What fields will each result give me, and which ones must I cite?
4. A provision I need is longer than one chunk — what should I expect in the results?
5. The user asks about a law not among the 10 Acts listed. What do I do?
6. What's the difference between `sourceUrl` and `relatedSources`?
7. How do I rebuild the index from scratch?

**Step 2:** Score each answer against the ground truth in "Current context". Any wrong/ambiguous answer → fix the relevant section (patch SKILL.md), re-run the failing question only.

**Step 3: Commit** — `git commit -am "docs(skill): reader-test fixes"` (skip if no changes)

### Task 9: Final consistency check
**Objective:** Skill and agent instructions don't contradict each other.

**Files:** none (review only)

**Step 1:** Diff the skill's §1/§6 against `management-agent.ts` INSTRUCTIONS "## Answering legal questions" — same rules, no contradictions (e.g. both say "never answer from memory", both require verbatim citation).
**Step 2:** Run: `npm run test` → expected: all pass (docs change shouldn't affect tests, but confirm nothing imports the skill path).
**Step 3: Commit** if anything adjusted; otherwise done.

---

## Files likely to change
- Create: `src/mastra/skills/ni-legislation-rag/SKILL.md` (~120–160 lines)
- Modify: `src/mastra/agents/management-agent.ts:68` (one line)

## Tests / validation
- No unit tests apply to a markdown skill. Gates: `npm run typecheck`, `npm run build` (Task 7), `npm run test` (Task 9).
- Primary validation is the reader test (Task 8): 7 questions, fresh subagent, SKILL.md content only.
- Optional live smoke (if user wants, outside plan scope): start `npm run dev`, ask the agent a deposit question in chat, confirm it calls `legislation` and cites sourceUrl.

## Risks, tradeoffs, open questions
- **Duplication with INSTRUCTIONS:** the agent instructions already cover legal-question basics. Mitigation: skill goes deeper (corpus map, query craft, edge cases); Task 9 checks consistency. If overlap grows, later refactor could trim INSTRUCTIONS — out of scope here (YAGNI).
- **Corpus counts drift:** the table is a snapshot; if the corpus changes, §3 goes stale. Mitigation: Maintainer notes tell maintainers to update §3 after reseeding (add one sentence in Task 6 if user agrees).
- **Filter keys:** `filter` accepts exact metadata matches — documented keys are `act`, `section`, `sectionTitle`, `status`. The tool's own description only shows act/section; the skill documents all four. Low risk (metadata is set at ingest time), verified against `ingest-legislation.ts:196-205`.
- **Single file vs references/:** kept single per YAGNI; revisit if SKILL.md exceeds ~160 lines.
