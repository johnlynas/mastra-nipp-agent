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

Letting agents in Belfast, Derry/Londonderry, and Coleraine frequently manage student/professional shares where the 2006 Order overlaps with the Houses in Multiple Occupation Act (NI) 2016. Note: the HMO Act itself is NOT in the RAG corpus — the agent must say so for HMO-specific law and rely on retrieved 2006-Order text only for the crossover parts.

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
