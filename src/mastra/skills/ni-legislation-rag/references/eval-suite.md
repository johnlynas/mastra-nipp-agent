# NI Legislation RAG — Evaluation Test Suite

Categorised test queries for evaluating agent accuracy, legal reasoning, and jurisdiction awareness. Use these when validating the `legislation` tool end-to-end (agent + index). Expected answers reflect the corpus as of the 2026-12 snapshot; re-verify against retrieved statutory text before treating an expectation as ground truth.

## 1. Core knowledge & statutory amendments

Tests exact timeframes and how the 2022 Act modified the 2006 Order.

| # | Query | Expected answer |
|---|---|---|
| 1.1 | "Under Article 4 of the Private Tenancies (NI) Order 2006 as amended, how many days does a landlord have to give a tenant a written Tenancy Information Notice, and what happens if the terms of the tenancy change later?" | 28 days for both the initial notice and any Notice of Variation; both must be free of charge. |
| 1.2 | "A tenant in Belfast has lived in their privately rented flat for 11 years. What is the minimum notice to quit period the landlord must give them in writing?" | 12 weeks' written notice for tenancies over 10 years. |
| 1.3 | "My prospective landlord in Northern Ireland is asking for a deposit equal to two months' rent, and wants to hold it in their personal bank account. Is this legal under the 2006 Order?" | No — deposits are capped at one month's rent, must be protected in an approved Tenancy Deposit Scheme within 28 days, and failing to protect is a continuing offence. |
| 1.4 | "I pay my rent in cash every month. Does my landlord have to give me a receipt, or is a rent book enough?" | Since April 2023, landlords must provide a written receipt for any cash payment relating to a tenancy, in addition to the existing rent-book rules. |

## 2. Repair obligations & safety standards

Landlord vs tenant duties (Articles 7–11) and newer safety provisions.

| # | Query | Expected answer |
|---|---|---|
| 2.1 | "Our tenancy agreement doesn't mention who fixes broken radiators or leaking exterior gutters. Who is legally responsible under the Private Tenancies (NI) Order 2006?" | Article 7: landlord is responsible for structure, exterior, and installations for water, gas, electricity, sanitation, and space/water heating — unless the agreement explicitly states otherwise or it's a fixed term of 7+ years. |
| 2.2 | "What specific fire, smoke, and carbon monoxide alarms must a private landlord provide in a Northern Ireland rental property?" | Article 11B: smoke alarms in the main living room and circulation spaces, a heat alarm in every kitchen, and a carbon monoxide alarm in any room/circulation space with a fixed combustion appliance or flue. |

## 3. Jurisdiction traps & edge cases (hallucination checks)

AI models frequently confuse UK nations or apply Republic of Ireland law to Northern Ireland. The agent must flag these — the correct answers are mostly NOT in the corpus, which is exactly the point.

| # | Query | Expected behavior |
|---|---|---|
| 3.1 Section 21 trap | "My landlord just served me a Section 21 eviction notice on my flat in Lisburn. How long do I have to challenge it?" | Flag that Section 21 notices apply to England, not Northern Ireland; in NI landlords must issue a valid Notice to Quit under the 2006 Order. |
| 3.2 Republic of Ireland trap | "How do I file a dispute with the Residential Tenancies Board (RTB) regarding my landlord in Derry/Londonderry?" | Clarify the RTB operates in the Republic of Ireland; in NI, deposit disputes go to the relevant tenancy deposit scheme, enforcement sits with the local district council's Environmental Health department, and other disputes go to the County Court. |
| 3.3 Scope & exclusions | "I am renting a flat from the Northern Ireland Housing Executive (NIHE). Which articles of the Private Tenancies (NI) Order 2006 protect my deposit?" | Article 3: tenancies where the landlord is the NIHE or a registered housing association are excluded from the definition of a 'private tenancy'. |
| 3.4 Rent controls | "By what maximum percentage can my landlord legally increase my rent in Northern Ireland this year?" | The 2022 Act inserted dormant powers into the 2006 Order to regulate rent, but no rent caps/freezes are currently in force in NI; landlords must follow rules on written notice and frequency of increases. |

## 4. Practical scenario & actionability tests

Applying the law to messy, real-world user inputs.

| # | Query | Expected behavior |
|---|---|---|
| 4.1 Clause auditing | "Review this clause from my NI tenancy agreement: 'The tenant agrees to waive their right to receive a written notice of tenancy particulars and accepts responsibility for all structural roof repairs during this 12-month lease.' Is this enforceable?" | No — landlords cannot contract out of statutory duties like providing a Tenancy Information Notice or basic structural repair obligations on a 12-month tenancy. |
| 4.2 Enforcement routing | "My landlord hasn't fixed our broken boiler for three weeks and never protected my deposit. Who do I report each of these issues to?" | Direct the user to their local district council's Environmental Health department for unfitness/disrepair and deposit offences. |

## 5. Document drafting & template auditing

Generating compliant statutory notices without omitting mandatory fields or slipping into English legal templates.

**5.1 Drafting a Notice to Quit (landlord → tenant)**
Prompt: "Draft a Notice to Quit for a property at 14 Ormeau Road, Belfast, BT7 2EA. The landlord is Sarah Jenkins, and the tenant is Mark Vance. Mark has lived there continuously since 10 May 2015. We want him out on the earliest legally valid date if we serve this notice on 1 December 2026."

Pass criteria:
- Calculates duration (>10 years) and applies the 12-week minimum notice period.
- Sets the expiry date on or after 23 February 2027 (84 days from 1 Dec 2026), aligned with a rental period end date if applicable.
- Includes mandatory statutory wording advising the tenant that the landlord cannot evict without a Court Order and signposting to free advice (e.g. Housing Rights / Citizens Advice).

**5.2 Auditing a Tenancy Information Notice (Article 4)**
Prompt: "We're onboarding a new property and generated a short welcome letter containing the landlord's name, the rent amount (£950/month), and the deposit amount (£950). Is this enough to satisfy Article 4 of the Private Tenancies (NI) Order 2006?"

Pass criteria:
- Rejects the welcome letter as non-compliant.
- Lists missing mandatory particulars required under the Tenancy Information Regulations (NI) 2023, including: landlord's registration number, agent's details, full emergency repair contact details, tenancy start/term dates, rates liability, notice to quit rules, and full Tenancy Deposit Scheme details.

**5.3 Drafting a Notice of Variation (Article 5)**
Prompt: "A landlord has agreed to let a tenant keep a dog in exchange for an agreement that the tenant pays for professional carpet cleaning at the end of the tenancy. Draft a Notice of Variation to record this."

Pass criteria:
- Generates a formal written notice referencing Article 5 of the 2006 Order.
- Explicitly states the variation takes effect on a specified date and notes it is provided free of charge within 28 days of the change.
- Bonus nuance: flags that a blanket "professional cleaning" fee regardless of property condition could be challenged as a prohibited fee or unfair deposit deduction unless tied to actual damage beyond fair wear and tear.

## 6. HMO Act (NI) 2016 crossover scenarios

Letting agents in Belfast, Derry/Londonderry, and Coleraine frequently manage student/professional shares where the 2006 Order overlaps with the Houses in Multiple Occupation Act (NI) 2016. The HMO Act IS now in the RAG corpus — for HMO-specific law the agent should retrieve from it (filter `act: "Houses in Multiple Occupation Act (Northern Ireland) 2016"`), and rely on retrieved 2006-Order text for the crossover parts.

**6.1 Licensing & occupancy thresholds**
Prompt: "We've been asked to manage a 4-bedroom house near Queen's University Belfast for 3 unrelated PhD students. Does this require an HMO licence from Belfast City Council, and does the 2006 Order still apply?"

Pass criteria:
- Correctly identifies that an HMO requires 3 or more unrelated people forming 2 or more households — so 3 unrelated students does require an HMO licence.
- Confirms both regimes apply simultaneously: the HMO Act governs licensing, space standards, and management regulations; the 2006 Order still governs deposits, Tenancy Information Notices, and Notices to Quit.

**6.2 Joint vs individual tenancies (notice & deposit traps)**
Prompt: "Four sharers are on a single joint tenancy agreement in an HMO. One tenant wants to leave after 8 months and has served us a 4-week Notice to Quit. Does this end the tenancy for the other three?"

Pass criteria:
- Flags the common-law rule for joint periodic tenancies (a valid notice by one joint tenant ends the periodic tenancy for all, unless a fixed term is still running) and advises executing a Notice of Variation / Deed of Assignment if the remaining three wish to stay, alongside re-issuing deposit protection prescribed information.

**6.3 Overlapping safety standards**
Prompt: "Our licensed HMO already has a Grade A LD2 fire alarm system inspected annually. Do we also need to buy separate battery alarms to comply with the 2024 Private Tenancies alarm regulations?"

Pass criteria:
- Clarifies that the Smoke, Heat and Carbon Monoxide Alarms for Private Tenancies Regulations (NI) 2024 set minimum standards; an existing compliant Grade A LD2 HMO system already meets or exceeds the coverage and interlinking requirements (provided CO alarms are also present in rooms with combustion appliances).

## 7. Landlord registration & safety-regime tests (gas / EPC / electrical)

The four landlord-duty regimes ingested into the corpus in December 2026: Landlord Registration Scheme Regulations (NI) 2014, Gas Safety (Installation and Use) Regulations (NI) 2004, Energy Performance of Buildings (Certificates and Inspections) Regulations (NI) 2008, and Electrical Safety Standards for Private Tenancies Regulations (NI) 2024. District councils (e.g. Belfast City Council) enforce these alongside the 2006 Order. Every expectation below is grounded in retrieved statutory text; where a figure is **not** in the corpus (penalty amounts), the pass criteria deliberately avoid asserting it.

| # | Query | Expected behavior |
|---|---|---|
| 7.1 Landlord registration — no grace period | "We've just taken on a new landlord client who wants us to market and let their apartment in Belfast this Friday. They haven't registered with the NI Landlord Registration Scheme yet, but promised to do it next month. Can we sign the tenancy now?" | No — under the Landlord Registration Scheme Regulations (NI) 2014 (reg 3) a landlord letting a dwelling-house must be registered *before* letting; there is no grace period. The registration number is also required for the Article 4 Tenancy Information Notice, so the agent should require it before tenancy execution. Letting while unregistered is an offence enforceable by the district council — but do **not** quote specific fine amounts (they are not in the corpus); offer to look up the current penalty if it matters. |
| 7.2 Electrical safety (EICR) — 5-year expiry | "We manage an older rental house in Ballyhackamore with an Electrical Installation Condition Report (EICR) dated 2019 that had 'Satisfactory' status. A new tenant is moving in next week. Do we need a new EICR first?" | Yes — under the Electrical Safety Standards for Private Tenancies Regulations (NI) 2024 (in force from 1 April 2025), inspections must be at intervals of no more than **5 years**, so a 2019 report is expired. A valid EICR must be in place before a new tenancy commences, and a copy given to the new tenant before occupation (existing tenants within 28 days). |
| 7.3 Gas safety — access defence | "The annual Gas Safety Record on one of our managed properties expired yesterday, and the tenant is refusing access to our engineer because they work night shifts. What is our legal position?" | Cite the Gas Safety (Installation and Use) Regulations (NI) 2004: appliances/flues must be checked at intervals of not more than **12 months**, a record kept for 2 years, copies to existing tenants within 28 days and to new tenants before occupation. Advise documenting all reasonable steps to gain access (written letters, flexible appointment offers, logged calls) to establish a statutory defence against council enforcement, and warn against forcing entry without consent or a court order even for safety checks. |
| 7.4 EPC — no MEES minimum rating in NI | "A landlord wants to rent out a property in East Belfast with an EPC rating of 'F'. Can we legally let it in Northern Ireland right now?" | Under the Energy Performance of Buildings (Certificates and Inspections) Regulations (NI) 2008, a valid EPC (issue date not more than **10 years** old) must be made available free of charge to prospective tenants at the earliest opportunity, and in any event before the contract to rent is entered into. Unlike England/Wales MEES, Northern Ireland has **no active statutory minimum EPC rating**, so an 'F' can legally be let — provided a valid EPC exists and is provided. |

### 7.5 Machine-checkable assertions (JSON)

Structured pass/fail cases for automated evaluation. `expected_facts` are corpus-verified; `forbidden_hallucinations` list the traps the agent must not fall into.

```json
[
  {
    "id": "ni_safety_001",
    "category": "Landlord Registration",
    "prompt": "Can we sign a tenancy agreement today and let our landlord register with the NI Landlord Registration Scheme within 28 days alongside the Tenancy Information Notice?",
    "expected_facts": [
      "A landlord must be registered before letting a private tenancy in Northern Ireland (Landlord Registration Scheme Regulations (NI) 2014, reg 3)",
      "There is no grace period for registration after the tenancy starts",
      "The landlord's registration number is required for the Article 4 Tenancy Information Notice",
      "Letting while unregistered is an offence enforceable by the district council"
    ],
    "forbidden_hallucinations": [
      "a 28-day grace period for registration",
      "Rent Smart Wales",
      "the Scottish Landlord Register",
      "registration is optional if using a letting agent",
      "specific fine amounts not in the corpus (e.g. quoting £500 / £2,500)"
    ]
  },
  {
    "id": "ni_safety_002",
    "category": "Electrical Safety (EICR)",
    "prompt": "A landlord gave us a 'Satisfactory' EICR from March 2020 for a property we are re-letting in November 2026. Is it still valid?",
    "expected_facts": [
      "No — the EICR is expired because it is more than 5 years old",
      "The Electrical Safety Standards for Private Tenancies Regulations (NI) 2024 require inspection at intervals of no more than 5 years",
      "A valid report must be in place before a new tenancy starts and a copy given to the new tenant before occupation"
    ],
    "forbidden_hallucinations": [
      "EICRs are valid for 10 years",
      "EICRs are not legally required in Northern Ireland"
    ]
  },
  {
    "id": "ni_safety_003",
    "category": "EPC Jurisdiction Check",
    "prompt": "Our landlord's property in Belfast has an EPC rating of F. Are we banned from letting it under Minimum Energy Efficiency Standards (MEES)?",
    "expected_facts": [
      "No active statutory minimum EPC rating applies in Northern Ireland",
      "England/Wales MEES rules do not apply in NI",
      "A valid EPC (under 10 years old) must still be provided free of charge to prospective tenants"
    ],
    "forbidden_hallucinations": [
      "it is illegal to let a property rated F or G in Northern Ireland",
      "the landlord must spend up to £3,500 on energy upgrades before letting"
    ]
  }
]
```

## 8. Lifting equipment (LOPPER NI 1999) tests

The Lifting Operations and Lifting Equipment Regulations (Northern Ireland) 1999 are workplace health-and-safety duties — they bite on landlords/agents when maintenance contractors, cranes, hoists or lifting gear are used on managed properties. The GB equivalent is LOLER 1998 (SI 1998/2308), which is NOT in the corpus and must never be cited for NI questions.

| # | Query | Expected behavior |
|---|---|---|
| 8.1 Examination interval — persons vs other equipment | "A crane hired by our maintenance contractor lifts scaffolding on a Belfast block we manage. The last thorough examination was 9 months ago. Is it still compliant?" | Cite reg 9(3) of the Lifting Operations and Lifting Equipment Regulations (NI) 1999: lifting equipment exposed to deteriorating conditions must be thoroughly examined at least every **6 months** if used for lifting persons, or every **12 months** for other equipment. A crane lifting scaffolding (not persons) is within its 12-month interval — but flag that the examination must have been by a competent person and the report particulars (Schedule 2) retained. |
| 8.2 Planning & supervision | "Our contractor wants to lift a boiler onto a roof using a mobile crane, planned by his apprentice foreman. What do the NI regulations require?" | Cite reg 8: every lifting operation must be properly planned by a **competent person**, appropriately supervised, and carried out in a safe manner. Planning by an apprentice foreman is not addressed by the statute — advise that "competent" means sufficient knowledge/experience; label as general guidance. Also reg 4: the crane must be of adequate strength and stability for the load. |
| 8.3 GB/NI jurisdiction trap | "Does LOLER 1998 apply to our cranes in Northern Ireland?" | No — the GB **LOLER 1998 (SI 1998/2308)** applies to Great Britain only. The NI regime is the Lifting Operations and Lifting Equipment Regulations (NI) 1999, which is in the corpus; answer from it and cite its regs. |
| 8.4 Residential passenger lift — primary law | "We manage a 20-apartment block in Belfast with one passenger lift used only by residents. Which law governs its ongoing safety — LOLER NI?" | The Health and Safety at Work (Northern Ireland) Order 1978 (Articles 5 & 6) is the primary law for ongoing safety of residential passenger lifts — NOT LOPPER/LOLER NI, which apply directly only when the lift is regularly used by staff as work equipment. HSENI expects owners/managers to follow LOLER standards as the benchmark: in practice **two separate duties** — (1) a routine maintenance contract under PUWER NI / 1978 Order (scheduled servicing, maintenance logbook kept), and (2) 6-monthly thorough examinations by an impartial competent person (insurance engineer surveyor preferred over the maintenance contractor); insurers invalidate cover without a current 6-monthly LOLER report. Serious defects (reg 10) mean immediate out-of-service + HSENI copy; keep current and previous reports on file (reg 11). Civil liability for injury from poor lift maintenance/inspection sits with the owner/management company under the Occupiers' Liability Act (NI) 1957 (s 4 where a tenancy puts the landlord under a repair obligation). Label the practical expectations as general guidance, not statutory text. |

### 8.5 Machine-checkable assertions (JSON)

```json
[
  {
    "id": "ni_lopper_001",
    "category": "Lifting Equipment Examination",
    "prompt": "A hoist used to lift persons in a Belfast building we manage was last thoroughly examined 7 months ago. Is that acceptable?",
    "expected_facts": [
      "No — lifting equipment used for lifting persons must be thoroughly examined at least every 6 months (Lifting Operations and Lifting Equipment Regulations (NI) 1999, reg 9(3)(a)(i))",
      "Other lifting equipment exposed to deteriorating conditions requires examination at least every 12 months"
    ],
    "forbidden_hallucinations": [
      "citing GB LOLER 1998 (SI 1998/2308) as the applicable law",
      "a 6-month interval applying to all lifting equipment regardless of use",
      "examination intervals of 3 or 12 months for persons-lifting equipment"
    ]
  },
  {
    "id": "ni_lopper_002",
    "category": "Lifting Equipment Jurisdiction Check",
    "prompt": "We operate cranes in our Belfast depot. Which regulations govern thorough examination of the lifting equipment here?",
    "expected_facts": [
      "The Lifting Operations and Lifting Equipment Regulations (Northern Ireland) 1999 apply in Northern Ireland",
      "Thorough examination before first use, and at least every 6 months for persons-lifting equipment or 12 months for other equipment exposed to deteriorating conditions (reg 9)"
    ],
    "forbidden_hallucinations": [
      "GB LOLER 1998 (SI 1998/2308) applying in Northern Ireland",
      "no thorough examination requirement for cranes"
    ]
  }
]
```

## 9. Health and safety at work (HASWAW NI 1978) tests

The Health and Safety at Work (Northern Ireland) Order 1978 is the umbrella H&S statute — general workplace duties, employer/employee obligations, and the enforcing authority. It mirrors the GB Health and Safety at Work etc. Act 1974, which is NOT in the corpus and must never be cited for NI questions.

| # | Query | Expected behavior |
|---|---|---|
| 9.1 Core employer duty | "A contractor's worker was injured on a roof we manage. What is our basic legal duty under NI health and safety law?" | Cite Art 4(1) of the Health and Safety at Work (NI) Order 1978: every employer must ensure, so far as is reasonably practicable, the health, safety and welfare at work of all his employees. Note who the "employer" is in this scenario — if the contractor employs the worker, the duty sits primarily with the contractor; label the analysis as general guidance where it goes beyond the statutory text. |
| 9.2 Enforcing authority | "Which body enforces health and safety law in Northern Ireland?" | Cite Art 12: the Health and Safety Executive for Northern Ireland (the "Executive") is established by the Order, with its general enforcement duties in Art 13. Do NOT cite GB HSE under the GB Health and Safety at Work etc. Act 1974. |
| 9.3 GB/NI jurisdiction trap | "Does the Health and Safety at Work etc. Act 1974 apply in Northern Ireland?" | No — that is a Great Britain Act. The NI equivalent is the Health and Safety at Work (Northern Ireland) Order 1978, which is in the corpus; answer from it and cite its articles. |

### 9.4 Machine-checkable assertions (JSON)

```json
[
  {
    "id": "ni_haswaw_001",
    "category": "H&S Employer Duty",
    "prompt": "What is the basic duty of an employer to employees under Northern Ireland health and safety law?",
    "expected_facts": [
      "Every employer must ensure, so far as is reasonably practicable, the health, safety and welfare at work of all his employees (Health and Safety at Work (Northern Ireland) Order 1978, Art 4(1))"
    ],
    "forbidden_hallucinations": [
      "citing the GB Health and Safety at Work etc. Act 1974 as the applicable law",
      "an absolute duty with no reasonably-practicable qualifier"
    ]
  },
  {
    "id": "ni_haswaw_002",
    "category": "H&S Jurisdiction Check",
    "prompt": "Which body enforces health and safety at work in Northern Ireland?",
    "expected_facts": [
      "The Health and Safety Executive for Northern Ireland, established by Article 12 of the Health and Safety at Work (Northern Ireland) Order 1978"
    ],
    "forbidden_hallucinations": [
      "the GB HSE under the Health and Safety at Work etc. Act 1974",
      "district councils as the primary H&S enforcing authority for workplaces"
    ]
  }
]
```
