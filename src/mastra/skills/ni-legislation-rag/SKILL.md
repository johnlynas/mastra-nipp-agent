---
name: ni-legislation-rag
description: Use when answering ANY question about Northern Ireland property, housing or tenancy law — tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold enfranchisement, housing associations. Drives the `legislation` RAG tool.
---

# NI Legislation RAG Playbook

## 1. What this is & when to use it

You have a `legislation` tool: semantic (vector) search over the Northern Ireland property and housing statute corpus — **775 in-force provisions** across 10 Acts/Orders, embedded with Ollama (`nomic-embed-text`) into a LibSQL vector index. Retrieval is two-stage: a wide candidate pool by cosine similarity, then an LLM relevance scorer that disambiguates overlapping provisions before the top results reach you.

**When to use it:** ANY question about tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold matters, housing associations, or NI property law in general.

- **ALWAYS call `legislation` before answering a legal question.** Never answer from memory alone — the retrieved statutory text is your only source of truth.
- The tool is read-only search; it never mutates portal data. No confirmation needed to call it.

## 2. Tool contract

**Parameters:**

| Parameter | Required | Type | Meaning |
|---|---|---|---|
| `queryText` | yes | string | The legal question, phrased precisely (see §4). |
| `filter` | no | JSON object | Exact metadata matches. Valid keys: `act`, `section`, `sectionTitle`, `status`. Example: `{"act": "Private Tenancies (NI) Order 2006"}` or `{"act": "...", "section": "5ZC"}`. Act names must match the corpus map in §3 exactly. |

**Result metadata fields** — every result carries all of these:

| Field | Meaning |
|---|---|
| `text` | The statutory chunk text — this is the content you rely on and quote from. |
| `act` | Full Act/Order name, e.g. "Private Tenancies (NI) Order 2006". |
| `section` | Article/Section number within the Act (e.g. "5ZC"). Note: Schedules reuse plain numbers — see §5. |
| `sectionTitle` | Title of the provision, if one exists (may be empty). |
| `status` | Legal status; every provision in the current corpus is `InForce`. |
| `sourceUrl` | legislation.gov.uk URL for this exact provision — cite it verbatim. |
| `relatedSources` | URLs of amending-Act provisions that touch the same text (provenance). May be empty. |
| `chunkIndex` | 0-based position of this chunk within its provision (long provisions span multiple chunks). |

The tool returns the top-K chunks (default 5 after reranking), each with the metadata above plus its similarity score.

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
