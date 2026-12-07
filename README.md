# mastra-nipp-agent

A Mastra AI agent for the **NIPP property-management portal** in Northern
Ireland, with two capabilities:

1. **Portal operations** — controls the portal through its REST API (via the
   Portal MCP server). You ask in plain language ("list work orders for Test
   Tenant", "ban that user"), the agent picks the right tool, and the portal's
   own RBAC enforces every call.
2. **NI property-legislation RAG** — answers legal questions (tenancy deposits,
   notice to quit, fitness certificates, rent control, …) from a vector index
   of Northern Ireland housing/property statutes, citing the exact provision
   and its legislation.gov.uk source. See [Legislation RAG](#legislation-rag).

The design lives in [docs/DESIGN.md](./docs/DESIGN.md); the original
multi-phase plan is in [docs/PLAN.md](./docs/PLAN.md), and the ground-truth
tool mapping in [docs/domain-mapping.json](./docs/domain-mapping.json).

## How it fits together

```mermaid
graph TB
    UI["Chat UI<br/>Next.js + AI Elements"] -->|"Bearer token (primary)<br/>/ session cookie"| AGENT

    subgraph "mastra-nipp-agent (:3002) — this repo"
        AGENT["Management Agent<br/>(Mastra, Ollama 27B)"]
        TOOLS["15 domain tools<br/>grouped by service"]
        LEGTOOL["legislation tool<br/>(RAG query + rerank)"]
        MCP_CLIENT["MCPClient<br/>(Streamable HTTP)"]
        VEC[("mastra.db — LibSQL<br/>agent storage +<br/>vector index")]
        AUTH["BetterAuth verification<br/>(shared secret + DB with portal)"]
    end

    subgraph "mastra-nipp-mcp (:4112)"
        MCP_SERVER["Portal MCP Server<br/>177 tools from OpenAPI spec"]
    end

    subgraph "nipp-0111 (:3000)"
        PORTAL["NIPP Portal API<br/>(RBAC, tenant isolation)"]
        DB[("PostgreSQL")]
    end

    UI -.->|"sign in once"| PORTAL
    AGENT --> TOOLS --> MCP_CLIENT --> MCP_SERVER --> PORTAL --> DB
    AGENT --> LEGTOOL --> VEC
    AUTH -.->|verify session| DB

    style AGENT fill:#fff3e0
    style TOOLS fill:#fce4ec
    style LEGTOOL fill:#e8f5e9
    style MCP_SERVER fill:#e8f5e9
    style PORTAL fill:#f3e5f5
```

The key design decision: the portal's MCP server exposes **177 endpoint-level
tools**. Loading all of them into a local 27B model would burn ~40–60K tokens
of context and overwhelm tool selection. So the agent exposes only **15 domain
tools** (one per service area), each with an `action` enum that dispatches to
the right MCP tools on demand — a ~90% reduction in tool-definition context.

### Auth: two doors

The chat UI is embedded as an iframe inside the portal's admin Agent page, so
it authenticates through two doors (in order):

1. **Bearer token (primary).** The portal appends `?agentToken=*** to the
   iframe URL; the UI sends it back as `Authorization: Bearer *** better-auth's
   `bearer()` plugin rewrites that into a session cookie for the request, and
   the token is HMAC-verified against the shared `BETTER_AUTH_SECRET`. This is
   immune to the `__Secure-` cookie-name mismatch that breaks cookie auth over
   plain HTTP in production.
2. **Session cookie (fallback).** For direct browser access, the agent
   normalizes the portal's `__Secure-better-auth.session_token` name onto the
   non-secure name `getSession()` reads — so cookie auth works in both dev and
   prod instead of silently 401-ing.

## Legislation RAG

The `legislation` tool grounds legal answers in retrieved statutory text
instead of model memory. It searches a vector index of Northern Ireland
property and housing law — Property (NI) Order 1997, Private Tenancies (NI)
Order 2006, Private Tenancies Act (NI) 2022, the Housing (NI) Orders
1981/1983/1986/1988/1992, the Housing (Amendment) Acts 2010/2011, the
Conveyancing Act 1881, the Landlord Registration Scheme Regulations
(Northern Ireland) 2014, the Electrical Safety Standards for Private
Tenancies Regulations (Northern Ireland) 2024, the Gas Safety
(Installation and Use) Regulations (Northern Ireland) 2004, the Energy
Performance of Buildings (Certificates and Inspections) Regulations
(Northern Ireland) 2008, the Lifting Operations and Lifting Equipment
Regulations (Northern Ireland) 1999, the Health and Safety at Work
(Northern Ireland) Order 1978, the Provision and Use of Work Equipment
Regulations (Northern Ireland) 1999, the Management of Health and Safety
at Work Regulations (Northern Ireland) 2000, the Occupiers' Liability
Act (Northern Ireland) 1957, and the Smoke, Heat and Carbon Monoxide
Alarms for Private Tenancies Regulations (Northern Ireland) 2024, and the
Houses in Multiple Occupation Act (Northern Ireland) 2016, the
the Rent (Northern Ireland) Order 1978, the Companies Act 2006 (UK-wide
company law extending to NI), the Tenancy Deposit Schemes Regulations
(Northern Ireland) 2012, and the Digital Markets, Competition and Consumers
Act 2024 and Consumer Rights Act 2015 (Turnover and Control) Regulations 2024
(UK-wide), and the Estate Agents Act 1979 (UK-wide, extends to NI — estate agent
fee disclosure under s.18), and the Data Protection Act 2018 (UK-wide, extends
to NI — personal data in property management), and the Data (Use and Access)
Act 2025 (UK-wide, extends to NI — access to customer/business data, digital
verification services, the Information Commission), and the Ground Rents Act
(Northern Ireland) 2001 (ground rent redemption on long leases/fee farm grants),
and the Leasehold (Enlargement and Extension) Act (Northern Ireland) 1971
(lease extension/enfranchisement, cross-referenced by the Ground Rents Act),
and the Reporting of Injuries, Diseases and Dangerous Occurrences Regulations
(Northern Ireland) 1997 (workplace injury/disease/dangerous-occurrence
reporting) — all sourced from legislation.gov.uk.

```mermaid
flowchart LR
    subgraph "Ingest (offline, npm run seed:law)"
        J["Corpus JSONL<br/>{text, metadata}<br/>act · section · status<br/>sourceUrl"] --> P1["Dedup across Acts<br/>(principal Order wins)"]
        P1 --> P2["Drop amending-Act<br/>wrapper sections (>70%<br/>already indexed)"]
        P2 --> P3["Chunk ~1000 chars<br/>(150 overlap, header<br/>carry-over)"]
        P3 --> E["Embed via Ollama<br/>nomic-embed-text (768d)"]
        E --> V[("mastra.db — LibSQL<br/>ni_legislation index<br/>(cosine)")]
    end

    subgraph "Query (per user question)"
        Q["queryText + optional<br/>metadata filter<br/>{act, section}"] --> S["Vector search<br/>(wider candidate pool)"]
        S --> R{"Reranker<br/>enabled?"}
        R -->|yes| RS["LLM relevance scorer<br/>(same local Ollama model)<br/>top-K 5"]
        R -->|no| T
        RS --> T["Top chunks + metadata:<br/>act, section, statutory text,<br/>legislation.gov.uk sourceUrl,<br/>relatedSources (amending Acts)"]
    end

    V -.->|"candidates"| S
    T --> A["Agent cites Act +<br/>section verbatim;<br/>chat UI renders<br/>citation badges"]
```

Design notes:

- **One database, zero extra infrastructure.** The vector index lives in the
  same LibSQL file as agent storage (`MASTRA_DB_URL`, default
  `<project root>/mastra.db`) — SQLite vector search, no separate vector DB.
- **Reranking disambiguates overlapping provisions.** Several Acts carry
  copies of the same article (e.g. Article 5ZC in both the 2006 Order and the
  2022 Act). LibSQL fetches a wider candidate pool by cosine similarity, then
  an LLM relevance scorer on the same local Ollama model re-scores each
  candidate against the exact question (weights: semantic 0.5 / vector 0.3 /
  position 0.2) before the top-K reaches the agent. Disable with
  `RERANKER_ENABLED=false` for lower latency.
- **Citations, not vibes.** Every result carries `act`, `section`, `status`,
  the legislation.gov.uk `sourceUrl`, and `relatedSources` (amending-Act
  links). The agent is instructed to cite these verbatim and never answer a
  legal question from memory; the chat UI renders them as clickable citation
  badges. If retrieval finds nothing relevant, the agent says so.
- **Deterministic ingestion.** Chunk IDs are content-derived hashes, so
  `npm run seed:law` is idempotent — re-running overwrites cleanly. Pass
  `--rebuild` to drop and recreate the index first.

```bash
# (Re)seed the legislation index — needs Ollama running
npm run seed:law                          # uses the bundled data/ corpus
npm run seed:law path/to/corpus.jsonl     # explicit corpus
npm run seed:all                          # every data/*.jsonl, in one command
npm run seed:law --rebuild                # clean rebuild (drop index first)
```

The vector index lives in `mastra.db` (LibSQL), which is **gitignored** — it's a
derived artifact, not source. The committed `data/*.jsonl` corpora are the
single source of truth, so after a fresh clone run `npm run seed:all` once to
rebuild the whole index (idempotent; deterministic chunk IDs mean re-runs
overwrite cleanly).

### Seeding additional Acts (e.g. Landlord Registration Scheme Regulations 2014)

The index is a single upsert-into-one-index design, so adding a new Act is
just "ingest its JSONL alongside the existing corpus" — no separate index, no
rebuild of the old data:

```bash
# Seed the Landlord Registration Scheme Regulations (NI) 2014 into the same
# ni_legislation index. Idempotent: deterministic chunk IDs mean re-running
# overwrites only this Act's chunks and leaves the other Acts untouched.
npm run seed:law data/nisr_2014_landlord_registration_chunks.jsonl

# Same for the Electrical Safety Standards for Private Tenancies Regulations (NI) 2024
npm run seed:law data/nisr_2024_electrical_safety_chunks.jsonl

# Same for the Gas Safety (Installation and Use) Regulations (NI) 2004
npm run seed:law data/nisr_2004_gas_safety_chunks.jsonl

# Same for the Energy Performance of Buildings (Certificates and Inspections) Regulations (NI) 2008
npm run seed:law data/nisr_2008_epb_certificates_chunks.jsonl

# Same for the Lifting Operations and Lifting Equipment Regulations (NI) 1999
npm run seed:law data/nisr_1999_lopper_chunks.jsonl

# Same for the Health and Safety at Work (Northern Ireland) Order 1978
npm run seed:law data/nisi_1978_haswaw_chunks.jsonl

# Same for the Provision and Use of Work Equipment Regulations (NI) 1999
npm run seed:law data/nisr_1999_puwer_chunks.jsonl

# Same for the Management of Health and Safety at Work Regulations (NI) 2000
npm run seed:law data/nisr_2000_mhsaw_chunks.jsonl

# Same for the Occupiers' Liability Act (Northern Ireland) 1957
npm run seed:law data/apni_1957_occupiers_liability_chunks.jsonl

# Same for the Smoke, Heat and Carbon Monoxide Alarms for Private Tenancies Regulations (NI) 2024
npm run seed:law data/nisr_2024_smoke_heat_co_alarms_chunks.jsonl

# Same for the Houses in Multiple Occupation Act (Northern Ireland) 2016
npm run seed:law data/nia_2016_hmo_chunks.jsonl

# Same for the Companies Act 2006 (UK-wide company law, extends to NI)
npm run seed:law data/ukpga_2006_companies_act_chunks.jsonl

# Same for the Rent (Northern Ireland) Order 1978
npm run seed:law data/nisi_1978_rent_chunks.jsonl

# Same for the Tenancy Deposit Schemes Regulations (NI) 2012
npm run seed:law data/nisr_2012_tenancy_deposit_chunks.jsonl

# Same for the DMCCA 2024 / Consumer Rights Act 2015 (Turnover and Control) Regulations 2024 (UK-wide)
npm run seed:law data/uksi_2024_1243_turnover_control_chunks.jsonl

# Same for the Estate Agents Act 1979 (UK-wide, extends to NI — estate agent fee disclosure, s.18)
npm run seed:law data/ukpga_1979_estate_agents_chunks.jsonl

# Same for the Data Protection Act 2018 (UK-wide, extends to NI — personal data in property management)
npm run seed:law data/ukpga_2018_data_protection_chunks.jsonl

# Same for the Data (Use and Access) Act 2025 (UK-wide, extends to NI — customer/business data access, Information Commission)
npm run seed:law data/ukpga_2025_data_use_access_chunks.jsonl

# Same for the Ground Rents Act (Northern Ireland) 2001 (ground rent redemption on long leases/fee farm grants)
npm run seed:law data/nia_2001_ground_rents_chunks.jsonl

# Same for the Leasehold (Enlargement and Extension) Act (Northern Ireland) 1971 (lease extension/enfranchisement — cross-referenced by the Ground Rents Act)
npm run seed:law data/apni_1971_leasehold_chunks.jsonl

# Same for the Reporting of Injuries, Diseases and Dangerous Occurrences Regulations (NI) 1997 (workplace injury/disease/dangerous-occurrence reporting)
npm run seed:law data/nisr_1997_riddor_chunks.jsonl
```

The corpus file follows the standard format — one JSON record per provision:
`{ "text": "<Act> — Section/Article <n>: \n<body>", "metadata": { act, section,
sectionTitle?, status, sourceUrl } }`. To add a future Act from
legislation.gov.uk, fetch its `data.xml`, extract each `<P1>` provision into
that shape (keeping the per-provision `sourceUrl`), write it to
`data/<slug>.jsonl`, and seed with the command above. Two things to keep in
mind:

- **`/made` can be empty.** Some older instruments (e.g. the Health and
  Safety at Work (NI) Order 1978) have an unpopulated as-made body —
  `/made/data.xml` returns `NumberOfProvisions="0"`. In that case use the
  current-version `data.xml` and the current-version provision URLs
  (`/article/N`, `/schedule/N/paragraph/M`) as `sourceUrl`. Repealed stubs
  (". . .") are dropped by the pipeline automatically.

- **Dedup priority.** The ingestion pipeline's principal-Act list
  (`PRINCIPAL_ACTS` in [src/mastra/ingest-legislation.ts](./src/mastra/ingest-legislation.ts))
  decides which copy wins when the same provision text appears in a principal
  Order and an amending Act. A brand-new standalone Act (like the Landlord
  Registration Scheme Regulations) has no such overlap, so it needs no changes
  there — but if you add an *amending* Act, expect its wrapper sections to be
  dropped when >70% of their text is already indexed under a principal.
- **Skill corpus map.** After seeding, update the provision counts in
  [src/mastra/skills/ni-legislation-rag/SKILL.md](./src/mastra/skills/ni-legislation-rag/SKILL.md)
  (§3) so the agent's notion of "what's in the corpus" stays accurate.

### Future corpus candidates (not yet ingested)

Ranked by value-to-effort. Add only when a real user question needs one —
the corpus is deliberately scoped to NI property/housing law plus the
UK-wide statutes that extend to it, and GB-only equivalents are excluded on
purpose (see the jurisdiction-trap notes in the skill).

- **Tier 1 — closes live cross-references.**
  - ~~Leasehold (Enlargement and Extension) Act (NI) 1971~~ — **now in corpus**
    (`data/apni_1971_leasehold_chunks.jsonl`); it is the "Act of 1971" cited
    throughout the Ground Rents Act.
  - Landlord & Tenant Law Amendment Act (Ireland) 1860 (c.154) — carved out by
    Ground Rents s.8(1)(b). **Blocked:** legislation.gov.uk serves no body text
    for it (`NumberOfProvisions="0"`, metadata only, in both current and
    `/enacted` versions), so it cannot be chunked from this source.
- **Tier 2 — topically adjacent; add on demand.**
  - Any specific housing "fitness"/repair Order not yet covered (the corpus
    claims fitness-certificate coverage — confirm a backing provision exists
    before relying on that claim).
  - Conveyancing / sale-of-land NI Orders, if the portal takes on purchase-side work.
- **Tier 3 — do NOT add.** GB-only equivalents (HMO Act 2004, Gas Safety Regs
  1998, MEES/minimum-EPC-rating, Occupiers' Liability Act 1957 c.31) are Great
  Britain law and are documented as jurisdiction traps in the skill.

## What's in this repo

```mermaid
graph LR
    subgraph "docs/"
        D["DESIGN.md<br/>architecture, auth,<br/>security"]
        P["PLAN.md<br/>9-phase implementation<br/>plan + checkpoints"]
        M["domain-mapping.json<br/>177 MCP tool IDs →<br/>15 domain tools"]
    end
    subgraph "scripts/"
        C["check-mapping-coverage.py<br/>drift check vs live server"]
        PR["probe-mcp-tools.sh<br/>dump live tool list"]
        SL["seed-legislation.ts<br/>ingest RAG corpus"]
        SM["smoke.mts<br/>load agent, probe RAG store"]
    end
    D --> P
    M --> P
    C --> M
    SL --> SM
```

| Path | What it is |
|------|-----------|
| [docs/DESIGN.md](./docs/DESIGN.md) | The full design: system architecture, tool-grouping strategy, BetterAuth shared-session auth, security model, risks. Read this first. |
| [docs/PLAN.md](./docs/PLAN.md) | The multi-phase implementation plan (Phases 1–9), each with steps, acceptance criteria, and a commit checkpoint. This is the working checklist. |
| [docs/domain-mapping.json](./docs/domain-mapping.json) | Ground truth: every one of the 177 live MCP tool IDs mapped to a domain-tool action (or explicitly deferred to v2). Generated from a live `tools/list` call on 2026-11-10. |
| [src/mastra/tools/legislation-tool.ts](./src/mastra/tools/legislation-tool.ts) | The `legislation` RAG tool — vector query + optional LLM reranker over the NI legislation index. See [Legislation RAG](#legislation-rag). |
| [src/mastra/ingest-legislation.ts](./src/mastra/ingest-legislation.ts) | The 5-pass ingestion pipeline (dedup → wrapper drop → chunk → embed → upsert) behind `npm run seed:law`. |
| [scripts/check-mapping-coverage.py](./scripts/check-mapping-coverage.py) | Probes the live MCP server and verifies the mapping still covers every tool — exits non-zero on drift. Run it after any portal OpenAPI spec change, before Phase 5. |
| [scripts/probe-mcp-tools.sh](./scripts/probe-mcp-tools.sh) | Dumps the MCP server's current tool list to `/tmp/mcp_tools_raw.txt` for debugging. |
| [scripts/seed-legislation.ts](./scripts/seed-legislation.ts) | CLI wrapper for the RAG ingestion pipeline (`npm run seed:law`). Idempotent; `--rebuild` for a clean index. |
| [scripts/smoke.mts](./scripts/smoke.mts) | Loads the Mastra instance, lists agents/tools, probes the RAG store — quick sanity check after config changes. |

## Dependencies (sibling repos / services)

| Service | Where | Role |
|---------|-------|------|
| NIPP portal (`nipp-0111`) | `:3000` | The app being controlled; owns login, RBAC, all business logic |
| Portal MCP server (`mastra-nipp-mcp`) | `:4112` | Translates MCP tool calls into authenticated portal API requests |
| Ollama | `:11434` | Local LLM — chat model `Swift-Qwen3.8-27B-Q4_K_S:latest`, plus the embedding model (`nomic-embed-text`) for the RAG index |
| Legislation corpus (JSONL) | `data/ni_legislation_chunks.jsonl`, `data/nisr_2014_landlord_registration_chunks.jsonl`, `data/nisr_2024_electrical_safety_chunks.jsonl`, `data/nisr_2004_gas_safety_chunks.jsonl`, `data/nisr_2008_epb_certificates_chunks.jsonl`, `data/nisr_1999_lopper_chunks.jsonl`, `data/nisi_1978_haswaw_chunks.jsonl`, `data/nisr_1999_puwer_chunks.jsonl`, `data/nisr_2000_mhsaw_chunks.jsonl`, `data/apni_1957_occupiers_liability_chunks.jsonl`, `data/nisr_2024_smoke_heat_co_alarms_chunks.jsonl`, `data/nia_2016_hmo_chunks.jsonl`, `data/ukpga_2006_companies_act_chunks.jsonl`, `data/nisi_1978_rent_chunks.jsonl`, `data/nisr_2012_tenancy_deposit_chunks.jsonl`, `data/uksi_2024_1243_turnover_control_chunks.jsonl`, `data/ukpga_1979_estate_agents_chunks.jsonl`, `data/ukpga_2018_data_protection_chunks.jsonl`, `data/ukpga_2025_data_use_access_chunks.jsonl`, `data/nia_2001_ground_rents_chunks.jsonl`, `data/apni_1971_leasehold_chunks.jsonl`, `data/nisr_1997_riddor_chunks.jsonl` | Pre-chunked NI property/housing statutes — offline input to `npm run seed:law` only; not needed at runtime. See [Seeding additional Acts](#seeding-additional-acts-e-g-landlord-registration-scheme-regulations-2014). |

The agent runs on **`:3002`**. Start order: portal → MCP server → Ollama →
agent. The legislation vector index must have been seeded at least once
(`npm run seed:law`) before legal questions work — the health probe reports it
as degraded until then.

## Environment variables

Copy `.env.example` to `.env` and fill in the blanks. Every variable has a
sane localhost default except where noted — the defaults match the standard
local dev layout (portal `:3000`, MCP server `:4112`, Ollama `:11434`).

| Variable | Default | Meaning |
|----------|---------|---------|
| `OLLAMA_BASE_URL` | `http://localhost:11434/v1` | Ollama's OpenAI-compatible Chat Completions endpoint (also serves embeddings) |
| `OLLAMA_MODEL` | `Swift-Qwen3.8-27B-Q4_K_S:latest` | Chat model ID — no `ollama/` prefix; it is added in code |
| `PORTAL_MCP_URL` | `http://localhost:4112/api/mcp/nipp-portal/mcp` | Streamable HTTP endpoint of the portal MCP server — where every domain tool call goes |
| `EMBEDDING_MODEL` | `nomic-embed-text` | Ollama embedding model for the RAG index — no `ollama/` prefix; added in code |
| `EMBEDDING_DIMENSIONS` | `768` | Must match the embedding model's output dimension (and the existing index) |
| `RAG_INDEX_NAME` | `ni_legislation` | Vector index name inside `mastra.db` |
| `LEGISLATION_SOURCE_PATH` | bundled `data/ni_legislation_chunks.jsonl` | Pre-chunked legislation corpus (JSONL: `{text, metadata}`) — input to `npm run seed:law` only; set a path to ingest a different corpus |
| `RERANKER_ENABLED` | `true` | LLM relevance scorer over retrieved candidates; adds one local-model call per legislation query — set `false` for lower latency |
| `RERANKER_TOP_K` | `5` | Final number of chunks returned after reranking |
| `MASTRA_DB_URL` | `file:<project root>/mastra.db` | LibSQL file holding agent storage **and** the legislation vector index (resolved from code, not cwd) |
| `BETTER_AUTH_SECRET` | — *(no default)* | **Must be byte-identical to the portal's** — session verification key. Rotation means updating both apps and restarting both |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Portal origin (session cookie base) |
| `DATABASE_URL` | — *(no default)* | **Must be the portal's PgBouncer pooler URL** (not a direct Postgres connection) — shared session DB for BetterAuth verification and the ban-status check. If this fails to connect, auth fails closed: every request 401s |
| `NEXT_PUBLIC_PORTAL_URL` | `http://localhost:3000` | Client-side login redirect target shown in the sign-in banner |
| `PORT` | `3002` | Dev server port (portal uses 3000, MCP server 4112) |

### The two shared values that must match the portal

`BETTER_AUTH_SECRET` and `DATABASE_URL` are the only non-optional values, and
both come straight from the portal's `.env`:

- **Secret mismatch** → every session HMAC-verifies as invalid → 401 on all
  agent routes.
- **Wrong DB URL** (e.g. pointing at raw Postgres `:5432` instead of the
  PgBouncer pooler, or a database without the portal's tables) → the ban-status
  check in `authorizeUser` throws and fails closed → 401 on all agent routes.

### Health probe

The agent exposes a public, unauthenticated liveness/readiness probe at
**`GET /ai-agent-health`** (root-level, like the MCP server's `/mcp-health`).
It reports two checks: `storage` (the agent's LibSQL store) and `legislation`
(the RAG vector index in the same file — degraded when missing/empty, i.e.
before the first `npm run seed:law`). Both are amber/degraded when down, since
the service keeps working without them (portal tools work without the index;
legal questions just can't be answered). A dead process is the only red state:
the probe returns 200 for healthy/degraded and 503 is reserved for a future
critical classification.

## Getting started

```bash
# 1. Configure
cp .env.example .env   # fill in BETTER_AUTH_SECRET + DATABASE_URL from the portal's .env

# 2. Seed the legislation index (needs Ollama running)
npm run seed:law

# 3. Run
npm run dev            # agent on :3002 — start order: portal → MCP server → Ollama → agent
```

Sanity checks: `curl localhost:3002/ai-agent-health` (both checks green), and
`npx tsx scripts/smoke.mts` to load the Mastra instance, list agents/tools,
and probe the RAG store.

## Recent changes

- **NI property-legislation RAG** (uncommitted). New `legislation` tool: LibSQL vector index of NI housing/property statutes, Ollama embeddings (`nomic-embed-text`), optional LLM reranker, 5-pass ingestion pipeline behind `npm run seed:law`, and the health probe's new `legislation` check. Agent renamed Portal → Management Agent; port moved to `:3002`. See [Legislation RAG](#legislation-rag).
- **Public `/ai-agent-health` endpoint** (`3b865ee`). Root-level liveness/readiness probe modeled on the MCP server's `/mcp-health`: reports `storage` (LibSQL), amber/degraded when down — a dead process is the only red state. See [Health probe](#health-probe).
- **Two-doored session auth for the embedded chat UI** (`3ab916b`). Added
  better-auth's `bearer()` plugin so the portal can pass a live session token
  via `?agentToken=*** the iframe URL, and normalized the `__Secure-` cookie
  name server-side as a fallback — fixing the prod-only 401 that kept the agent
  from rendering. The sign-in banner now opens in `_top`, and its callback
  points to `/dashboard/admin/agent`. See [Auth: two doors](#auth-two-doors).
