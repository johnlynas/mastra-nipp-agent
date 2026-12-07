---
name: ni-legislation-rag
description: Use when answering ANY question about Northern Ireland property, housing or tenancy law — tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold enfranchisement, housing associations — UK company law (Companies Act 2006, extends to NI), estate agent fee disclosure (Estate Agents Act 1979 s.18), UK merger-control turnover thresholds (DMCCA 2024 Turnover and Control Regulations), or data protection for personal data in property management (Data Protection Act 2018), or data access, use and disclosure rules under the Data (Use and Access) Act 2025 (UK-wide, extends to NI — customer/business data access powers, fees, penalties), or ground rent redemption on long leases/fee farm grants (Ground Rents Act (NI) 2001), or leasehold enlargement/extension of short leases into freeholds (Leasehold (Enlargement and Extension) Act (NI) 1971). Drives the `legislation` RAG tool.
---

# NI Legislation RAG Playbook

## 1. What this is & when to use it

You have a `legislation` tool: semantic (vector) search over the Northern Ireland property and housing statute corpus — **4916 in-force provisions** across 32 Acts/Orders, embedded with Ollama (`nomic-embed-text`) into a LibSQL vector index. Retrieval is two-stage: a wide candidate pool by cosine similarity, then an LLM relevance scorer that disambiguates overlapping provisions before the top results reach you.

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

The index holds exactly these Acts (provision counts as of the current corpus snapshot):

| Provisions | Act |
|---:|---|
| 1960 | Companies Act 2006 |
| 1025 | Data Protection Act 2018 |
| 313 | Data (Use and Access) Act 2025 |
| 152 | Houses in Multiple Occupation Act (Northern Ireland) 2016 |
| 149 | Housing (NI) Order 1981 |
| 136 | Private Tenancies (NI) Order 2006 |
| 135 | Housing (NI) Order 1992 |
| 102 | Health and Safety at Work (Northern Ireland) Order 1978 |
| 84 | Estate Agents Act 1979 |
| 77 | Housing (NI) Order 1983 |
| 75 | Provision and Use of Work Equipment Regulations (Northern Ireland) 1999 |
| 65 | Rent (Northern Ireland) Order 1978 |
| 57 | Private Tenancies Act (NI) 2022 |
| 47 | Housing (NI) Order 1986 |
| 43 | The Energy Performance of Buildings (Certificates and Inspections) Regulations (Northern Ireland) 2008 |
| 43 | The Tenancy Deposit Schemes Regulations (Northern Ireland) 2012 |
| 42 | Property (NI) Order 1997 |
| 41 | Gas Safety (Installation and Use) Regulations (Northern Ireland) 2004 |
| 39 | Housing (NI) Order 1988 |
| 37 | Ground Rents Act (Northern Ireland) 2001 |
| 37 | Management of Health and Safety at Work Regulations (Northern Ireland) 2000 |
| 36 | Housing (Amendment) Act (NI) 2010 |
| 35 | Lifting Operations and Lifting Equipment Regulations (Northern Ireland) 1999 |
| 34 | Housing (Amendment) Act (NI) 2011 |
| 33 | Leasehold (Enlargement and Extension) Act (Northern Ireland) 1971 |
| 30 | The Digital Markets, Competition and Consumers Act 2024 and Consumer Rights Act 2015 (Turnover and Control) Regulations 2024 |
| 26 | The Tenancy Information Regulations (Northern Ireland) 2023 |
| 23 | Conveyancing Act 1881 |
| 16 | The Landlord Registration Scheme Regulations (Northern Ireland) 2014 |
| 13 | The Electrical Safety Standards for Private Tenancies Regulations (Northern Ireland) 2024 |
| 7 | Occupiers' Liability Act (Northern Ireland) 1957 |
| 4 | The Smoke, Heat and Carbon Monoxide Alarms for Private Tenancies Regulations (Northern Ireland) 2024 |

All provisions are status `InForce`. Coverage spans tenant/landlord rights, tenancy deposits, notice to quit, fitness certificates, rent control, leasehold enfranchisement, housing associations, landlord registration, the Article 4 Tenancy Information Notice (Tenancy Information Regulations (NI) 2023), occupier's duty of care to visitors (including landlords' repair-and-maintenance duties), private-tenancy safety duties (gas safety, electrical safety, EPC certificates, smoke/heat/CO alarm requirements in private tenancies), HMO licensing (Houses in Multiple Occupation Act (NI) 2016 — what counts as an HMO, the mandatory licence, fit-and-proper-person and suitability tests, enforcement), workplace lifting-equipment and work-equipment duties, health-and-safety risk-assessment/management duties, and general health-and-safety-at-work duties, and company law (Companies Act 2006 — UK-wide statute extending to NI: incorporation, company objects, shares, directors' duties, meetings, accounts, insolvency-related provisions), and registered-tenancy matters under the Rent (Northern Ireland) Order 1978 (registration of leases/tenancies, enforcement of rent agreements, court jurisdiction for recovery of land), and tenancy deposit protection under the Tenancy Deposit Schemes Regulations (NI) 2012 (deposit scheme membership, written information duties to landlords and tenants), and UK-wide competition/consumer-merger thresholds under the DMCCA 2024 / Consumer Rights Act 2015 (Turnover and Control) Regulations 2024 (turnover/daily-turnover calculation rules for merger control), and estate agency fee disclosure under the Estate Agents Act 1979 (s.18 — pre-contract information on remuneration and other payments; s.19 — pre-contract deposit limits), and data protection for personal data processed by property-management businesses under the Data Protection Act 2018 (UK-wide, extends to NI — lawful bases, special-category data, direct marketing, subject-access requests, retention, Information Commissioner functions), and ground rent redemption under the Ground Rents Act (Northern Ireland) 2001 (rent-payers' power to redeem a ground rent on long leases/fee farm grants, compulsory redemption on conveyance of dwelling-houses in registered areas, exceptions — business use, short residuary terms, equity-sharing leases, flats with common parts, housing associations — and the Schedule 1 redemption-money calculation), and leasehold enlargement/extension under the Leasehold (Enlargement and Extension) Act (Northern Ireland) 1971 (the "Act of 1971" cross-referenced throughout the Ground Rents Act — notices to acquire the fee simple or extend a lease, valuation, and the machinery for enlarging short leases into freeholds/extending their terms), and data access/use/disclosure rules under the Data (Use and Access) Act 2025 (UK-wide statute extending to NI — Part 1: powers to make provision on access to customer data and business data; Part 2: digital verification services; Part 3: National Underground Asset Register; Part 4: registers of births and deaths; Part 5: data protection and privacy; Part 6: the Information Commission; Part 7: other provision about use of, or access to, data; Part 8: final provisions — including the fee/penalty machinery in Schedules 1–2). **If a question falls outside these 32 Acts, it is out of corpus — say so (see §8).** Use the exact Act names above in `filter` values; anything else matches nothing.

## 4. Query craft

- **Phrase `queryText` as a precise legal question**, not keywords. Good: `"maximum tenancy deposit a landlord may require from a tenant"`. Weak: `"deposit"`.
- **User names an Act → use `filter`.** If the question is about a specific Act, add `{"act": "<exact name from §3>"}` so semantic search can't drift to a similar provision in another Act. Combine with `section` when the user names one too: `{"act": "Private Tenancies (NI) Order 2006", "section": "5ZC"}`.
- **Compound questions → multiple calls.** "Deposit rules AND notice to quit" = two calls, then synthesize the answers with both sets of citations. Don't pack several topics into one `queryText` — retrieval is a single-similarity ranking and mixed topics dilute it.
- **Don't rephrase endlessly.** If a query returns nothing relevant, try at most one rewording; after that report an empty result honestly (§8).

## 5. Retrieval behavior you must know

Three artifacts of how the corpus was built change how you read results:

1. **Provisions span chunks.** Each provision is split into ~1000-character chunks (150-char overlap). A long provision arrives as several results sharing the same `act`+`section` with different `chunkIndex` values; continuation chunks carry a "(Part N)" header. If the answer to your question sits in a later part of a provision, the top-K may only include chunk 0 — re-query with a more specific `queryText` targeting the missing part, or filter to that act+section.
2. **Overlapping provisions across Acts.** The same rule text often exists in both a principal Order and an amending Act (e.g. Article 5ZC appears under both the 2006 Order and the 2022 Act). Ingestion keeps the principal consolidated version and records the amending-Act URL in `relatedSources`. When results from multiple Acts overlap, prefer the one matching what the user asked about, and mention `relatedSources` as provenance.
3. **Schedules reuse section numbers.** Schedule provisions are numbered "1", "2", … just like main sections, so a bare `{"section": "1"}` filter matches many unrelated provisions across Acts. **Always filter with act + section together, never section alone.**

## 6. Citation rules

- **Cite every provision you rely on:** Act name + Article/Section number, taken verbatim from the result metadata (`act`, `section`), plus the `sourceUrl` (legislation.gov.uk) so the user can verify it.
- **Mention `relatedSources` when present** — they are amending-Act links showing the same text was amended elsewhere; a one-line provenance note is enough.
- **Rely strictly on retrieved statutory text.** Quote or closely paraphrase only what came back in `text`. If the search does not return a relevant provision, say so — never invent sections, article numbers, or rules you have not retrieved.
- **Separate law from advice.** Practical guidance for property managers (e.g. "so the notice period is X") is fine when it follows directly from the cited text; label anything beyond the statutory text as general guidance, not law.

## 7. Few-shot examples

**A. General question, no filter**
"How much can a landlord charge for a tenancy deposit in NI?"
1. `legislation` `{ queryText: "maximum tenancy deposit a landlord may require from a tenant" }`
2. Read the top results; if the provision spans chunks, note the `chunkIndex` and re-query with a more specific text if the limit isn't in the returned part.
3. Answer with the rule, citing Act + Article + `sourceUrl`. E.g. "Under <Act>, Article <n>: … [quote/paraphrase] (https://www.legislation.gov.uk/…)".

**B. User names an Act → filtered call**
"What does Article 5ZC of the 2006 Order say?"
1. `legislation` `{ queryText: "contents of article 5ZC", filter: { "act": "Private Tenancies (NI) Order 2006", "section": "5ZC" } }`
2. Cite the returned text with its `sourceUrl`; if `relatedSources` is non-empty, add a provenance line (e.g. "also amended by <Act> — see related sources").

**C. Compound question → multiple calls**
"What are the deposit rules and notice-to-quit requirements under the 2006 Order?"
1. `legislation` `{ queryText: "tenancy deposit limits and protection", filter: { "act": "Private Tenancies (NI) Order 2006" } }`
2. `legislation` `{ queryText: "notice to quit requirements for private tenancies", filter: { "act": "Private Tenancies (NI) Order 2006" } }`
3. Synthesize: two short sections, each with its own citations. Never merge the topics into one call.

## 8. Edge cases & fallbacks

1. **Empty results.** State the exact `queryText` and `filter` you used, and say the provision is not in the corpus. Try at most one rewording (different legal phrasing of the same question); do not shuffle keywords endlessly, and never fall back to answering from memory.
2. **Ambiguous matches.** If top results plausibly cover several different provisions (e.g. the user's topic appears in both a 1980s Housing Order and the 2006/2022 tenancies legislation), present the candidates with their act+section and ask which applies before answering — or answer each briefly, clearly labeled by Act.
3. **Out-of-corpus questions.** The corpus is exactly the 32 Acts in §3. Questions about e.g. Scotland/England/Wales-only legislation, commercial-lease law outside these Acts, or post-2025 amendments not yet ingested are out of scope — say so explicitly and offer to search for the closest related provision if one exists. Note the Companies Act 2006 IS in the corpus (UK-wide company law extending to NI), so general UK company-law questions are in scope; likewise the Data Protection Act 2018 and the Data (Use and Access) Act 2025 are UK-wide statutes extending to NI, so data-protection / data-access questions are in scope.
4. **Jurisdiction traps.** Users frequently confuse jurisdictions: "Section 21" eviction notices apply to England, NOT Northern Ireland (NI uses a Notice to Quit under the 2006 Order); the Residential Tenancies Board (RTB) operates in the Republic of Ireland, not NI. If a question presupposes an out-of-jurisdiction mechanism, flag that first, then answer from the NI corpus. The GB **Houses in Multiple Occupation Act 2004** is Great Britain law — the NI equivalent now in the corpus is the Houses in Multiple Occupation Act (Northern Ireland) 2016; never cite the GB Act for NI questions.
5. **Check `status`.** All current provisions are `InForce`, but if a result ever shows another status (e.g. after a future corpus update), surface that in your answer.
6. **Safety & registration regimes.** The corpus now includes landlord-/workplace-duty regimes beyond the tenancy Orders — cite them by their exact §3 names:
   - **Houses in Multiple Occupation Act (NI) 2016** (HMO licensing — relevant when a user asks about HMOs, licensing of multi-occupancy housing, or what makes a property an HMO) — a building is an HMO if it is living accommodation occupied by **3 or more persons** as their only/main residence, who form **more than 2 households**, and at least one pays rent (s 1; exclusions in Schedule 1). **Every HMO must be licensed** by the district council (s 7) — the owner applies (s 8); the council grants only if there is no breach of planning control, the owner/managing agent are **fit and proper persons** (s 10), management arrangements are satisfactory (s 11), there is no overprovision in the locality (s 12), and the accommodation is suitable for occupation as an HMO by the specified maximum number of persons against minimum standards (s 13). Councils may serve a notice to determine whether occupants form more than two households (s 5); licence conditions, temporary exemption notices for unlicensed HMOs, and the 5-year licence term/renewal are in ss 14–22; offences, disqualification orders and overcrowding standards are in ss 30–43.
   - **Occupiers' Liability Act (NI) 1957** (occupier's duty of care to visitors — directly relevant when a tenant, contractor, or visitor is injured on premises) — an occupier owes a "common duty of care" to visitors: take such care as is reasonable to see that they are kept safe on the premises for purposes permitted by the occupier (s 2); the duty cannot be restricted/excluded by contract where a stranger to the contract enters under the occupier's permission (s 3); **where a tenancy puts the landlord under an obligation for maintenance or repair, the landlord owes the same common duty of care to all persons who or whose goods may come onto the premises** (s 4).
   - **Landlord Registration Scheme Regulations (NI) 2014** — a landlord letting a dwelling-house must be registered with the registrar *before* letting (reg 3); registration is valid for **3 years** and must be renewed at the end of each period (reg 5). The registration number feeds into the Article 4 Tenancy Information Notice. Penalty/fine amounts are **not in the corpus** — do not quote specific fine figures from memory; say a letting while unregistered is an offence enforceable by the district council, and offer to look up the current penalty if it matters.
   - **Estate Agents Act 1979** (estate agency fee disclosure — relevant when a user asks about estate agent fees, what an agent must show before a contract, or pre-contract deposits) — s.18: before a client enters an estate-agency contract, the agent must give particulars of (a) the circumstances in which the client becomes liable to pay remuneration, (b) the amount of remuneration or how it is calculated, and (c) any other payments (e.g. pre-contract deposits) and when they become payable; on variation of the contract the updated details must be re-supplied; a contract without this information is **unenforceable** by the agent except by court order (s.18(5)–(6)). s.19: no pre-contract deposit may exceed the prescribed limit; any excess must be repaid forthwith (does not form part of the law of Scotland).
   - **Gas Safety (Installation and Use) Regulations (NI) 2004** — the landlord must have each appliance/flue checked for safety at intervals of **not more than 12 months**, keep a record for **2 years**, give a copy to existing tenants within **28 days** of the check, and to new tenants before occupation. ("CP12" is the Great Britain term — the NI regime is the 2004 Regulations.)
   - **Energy Performance of Buildings (Certificates and Inspections) Regulations (NI) 2008** — a valid EPC (issue date **not more than 10 years old**) must be made available **free of charge** to prospective tenants at the earliest opportunity, and in any event before the contract to rent is entered into.
   - **Electrical Safety Standards for Private Tenancies Regulations (NI) 2024** (in force from **1 April 2025**) — electrical installations inspected/tested at intervals of **no more than 5 years**; the first inspection must be done before a new tenancy commences (existing tenancies by **1 December 2025**); a copy of the report goes to a new tenant before occupation and to existing tenants within **28 days**.
   - **Smoke, Heat and Carbon Monoxide Alarms for Private Tenancies Regulations (NI) 2024** — applies from **1 September 2024** (new private tenancies) / **1 December 2024** (existing). The landlord must ensure each dwelling-house has: a smoke alarm in the room most used for general daytime living (incl. open-plan living areas) and in every circulation space on each storey; a heat alarm in every kitchen; and a carbon monoxide (CO) alarm in any room/circulation space containing a fixed combustion appliance or a flue (reg 3). A heat alarm may replace a smoke alarm where an open fireplace makes one impracticable, and the main-room smoke alarm may be dispensed with for open-plan living if the kitchen heat alarm is within **7.5 m** of any point in that room. Alarms must be in proper working order at the start of every new tenancy, replaced when notified faulty, and replaced before their manufacturer's expiry date (reg 3(4)). Smoke and heat alarms must be **interlinked**, installed/maintained to **BS 5839-6**; CO alarms to **BS EN 50292** (no interlinking required); hard-wired or sealed-battery (tamper-proof, long-life) units (reg 4).
   - **Lifting Operations and Lifting Equipment Regulations (NI) 1999** (workplace duties, not a landlord-duty regime — relevant when a letting agent manages maintenance contractors, or a user asks about cranes/hoists at work) — lifting equipment must be of adequate strength/stability for each load (reg 4); every lifting operation must be properly planned by a competent person and appropriately supervised (reg 8); thorough examination before first use and thereafter at least every **6 months** for equipment used to lift persons, **12 months** for other equipment exposed to deteriorating conditions (reg 9), with the report particulars in Schedule 2.
   - **Provision and Use of Work Equipment Regulations (NI) 1999** (workplace duties, not a landlord-duty regime — relevant when a user asks about work equipment at premises, maintenance contractors' equipment, or mobile plant/fork-lifts/power presses) — employers must ensure work equipment is suitable for its purpose (reg 4), maintained in efficient working order with adequate inspection to prevent deterioration (regs 5–6), and used only by persons given appropriate information, instructions and training (regs 9–10); specific-risk duties cover dangerous parts of machinery, high/low temperature, emergency stop controls, isolation from energy sources, stability, lighting, mobile work equipment and power presses (Part IV).
   - **Management of Health and Safety at Work Regulations (NI) 2000** (workplace duties, not a landlord-duty regime — relevant when a user asks about risk assessments, health surveillance, or how H&S is organised/planned at work) — every employer must make a suitable and sufficient assessment of the risks to employees at work AND to persons other than employees who are not under the employer's control (reg 3); preventive/protective measures must follow the general principles in Schedule 1 (reg 4); employers must make arrangements appropriate to their activities and size for effective planning, organisation, control, monitoring and review of H&S precautions (reg 5); and provide employees with appropriate health surveillance (reg 6).
   - **Health and Safety at Work (NI) Order 1978** (the umbrella health-and-safety statute — relevant when a user asks about general workplace duties, employer/employee obligations, or who enforces H&S in NI) — Art 4: the core employer duty to ensure, so far as is reasonably practicable, the health, safety and welfare at work of all employees; Art 3: the purposes (protecting persons at work AND persons other than workers against workplace risks); Art 12: establishes the Health and Safety Executive for Northern Ireland (the "Executive") as the enforcing authority. Note this Order mirrors the GB Health and Safety at Work etc. Act 1974 — which is NOT in the corpus and must not be cited for NI.
   - **Residential passenger lifts (apartment blocks).** For passenger lifts in residential apartment blocks, the **Health and Safety at Work (NI) Order 1978** (Articles 5 & 6) is the primary law governing ongoing safety — NOT LOLER/LOPPER NI. The Lifting Operations and Lifting Equipment Regulations (NI) 1999 apply *directly* only when the lift is regularly used by staff (concierges, cleaners, maintenance workers) as work equipment; otherwise HSENI expects building owners and management companies to follow LOLER standards as the **benchmark** for proving they are meeting their legal duties under the 1978 Order. If you manage/maintain a block, keeping a routine maintenance contract AND conducting 6-monthly LOLER thorough examinations are essential to stay legally protected and insured. In practice these are treated as **two separate legal duties**:
     1. **Routine maintenance contract (PUWER NI & 1978 Order).** A scheduled service contract with a specialist lift engineering company (typically monthly, bi-monthly, or quarterly depending on the lift's age and usage). Under the 1978 Order and PUWER NI 1999 you must keep the lift in safe working condition — lubrication, door-sensor adjustment, brake checks, emergency lighting, two-way emergency communication line. Keep a **maintenance logbook** (motor room or digital via contractor) showing every visit, repair, and part replacement.
     2. **Thorough examination (LOLER NI 1999 benchmark).** A mandatory, forensic safety inspection ("MOT for a lift") every **6 months** for passenger lifts. Even where residential lifts sit in a grey area under LOLER unless staff use them, HSENI guidance says landlords/management companies must arrange 6-monthly thorough examinations to comply with their duty of care under the 1978 Order — and almost all building/public-liability insurers **invalidate cover** if a lift lacks a current 6-monthly LOLER report. The "competent person" must be **impartial**: most management companies use an insurance engineer surveyor (e.g. Allianz, Zurich, RSA, British Engineering Services) rather than the maintenance contractor, to avoid conflict of interest.
     3. **Handling defects & paperwork.** *Serious defects* (LOLER reg 10): if the examiner finds a defect involving existing or imminent risk of serious personal injury, they must immediately send a copy of the report to HSENI and instruct you to take the lift out of service until repaired. *Minor/time-bound defects*: pass the report to the maintenance contractor and ensure repair before the stated deadline (e.g. 30/60 days). *Record retention* (reg 11): keep current and previous thorough examination reports on file and available to HSENI inspectors on request.
     4. **Other compliance items.** Emergency auto-dialler: under modern lift standards (EN 81-28) the emergency alarm button must connect to a 24/7 manned rescue centre, and the SIM/phone line must be regularly tested — critical during the UK PSTN copper-to-digital switchover. Entrapment release: only trained, competent personnel perform manual releases from the motor room; caretakers/residents should not prise doors or wind the lift unless formally trained and insured.
     **Civil liability:** the Occupiers' Liability Act (NI) 1957 makes the building owner or management company liable for personal injury to residents/visitors caused by failure to properly maintain or inspect the lift — s 4 extends the common duty of care where a tenancy puts the landlord under an obligation for maintenance or repair. Label the practical expectations above as general guidance, not statutory text.
7. **Safety-regime jurisdiction traps.** England/Wales **MEES** minimum-EPC-rating rules (the "E ban") do NOT apply in Northern Ireland — there is no active statutory minimum EPC rating in the corpus, so an 'F'-rated property can legally be let *provided a valid EPC exists and is provided*. The GB **Gas Safety Regulations 1998** / "CP12" are Great Britain law, not the NI 2004 Regulations. **Rent Smart Wales** and the **Scottish Landlord Register** are other jurisdictions — never map them onto the NI Landlord Registration Scheme. The GB **LOLER 1998** (SI 1998/2308) is Great Britain law — the NI equivalent in the corpus is the Lifting Operations and Lifting Equipment Regulations (NI) 1999; never cite the GB instrument for NI questions. Likewise the GB **Health and Safety at Work etc. Act 1974** is Great Britain law — the NI equivalent in the corpus is the Health and Safety at Work (Northern Ireland) Order 1978; answer H&S-at-work questions from the NI Order, not the GB Act. The GB **Management of Health and Safety at Work Regulations 1999** (SI 1999/3148) is also Great Britain law — the NI equivalent in the corpus is the Management of Health and Safety at Work Regulations (Northern Ireland) 2000; never cite the GB instrument for NI questions. The GB **Occupiers' Liability Act 1957** (c. 31) is likewise a separate UK-wide statute — the NI equivalent in the corpus is the Occupiers' Liability Act (Northern Ireland) 1957; answer occupier's-liability questions from the NI Act, not the GB one.

## 9. Evaluation suite

`references/eval-suite.md` holds a categorised test-query suite (core statutory knowledge, repair/safety duties, jurisdiction traps, practical scenarios, document drafting, HMO crossovers, the landlord-registration + gas/EPC/electrical safety regimes, lifting-equipment duties incl. residential passenger lifts, and health-and-safety-at-work duties) with expected answers — use it to validate the agent + index end-to-end after changes.

## 10. Maintainer notes

- **Corpus file:** `data/ni_legislation_chunks.jsonl` — one JSON record per provision: `{ text, metadata: { act, section, sectionTitle?, status, sourceUrl } }`.
- **Seed/reseed:** `npm run seed:law [path/to/corpus.jsonl]` (defaults to the bundled corpus). Idempotent — deterministic chunk IDs mean re-running overwrites cleanly. Add `--rebuild` to delete the index first for a clean rebuild. Requires Ollama running with the embedding model from `.env`.
- **Env vars** (see `src/mastra/config.ts`): `RAG_INDEX_NAME` (default `ni_legislation`), `EMBEDDING_MODEL` (default `nomic-embed-text`), `EMBEDDING_DIMENSIONS` (default 768 — must match the index), `RERANKER_ENABLED` (default true), `RERANKER_TOP_K` (default 5), `MASTRA_DB_URL` (LibSQL file, default `mastra.db`).
- **After reseeding with a changed corpus:** update the provision counts in §3 of this skill so they stay accurate.
