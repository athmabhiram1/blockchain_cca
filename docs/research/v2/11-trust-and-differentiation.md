# 11 — Trust & Differentiation: What Makes a Complaint System Believable (and Demo-Winning)

**Context:** Student-built college complaint dApp (on-chain status + event timeline, staff roles, hash-only on-chain data). Judged by a security/blockchain architect. Goal: genuinely better + demo-impressive, not gimmicks.
**Date:** 2026-12-06 | **Type:** Research-only (no code)

---

## Executive takeaway

Real-world grievance research converges on one lesson: **people use systems they have seen work.** Responsiveness to the *first* report predicts all future use; secrecy kills use; fear of retaliation suppresses it. Blockchain's credible contribution is narrow but powerful: a **tamper-evident, publicly verifiable audit trail + role transparency**. Everything else (tokens, DAO votes, NFTs, AI auto-resolution) is a hype trap for this use case. The winning demo proves: *you cannot secretly rewrite history, anyone can verify it, and the college cannot hide delay* — with 6 honest metrics computed purely from events.

---

## A. 10 trust drivers (evidence → product implication)

| # | Trust driver | What the evidence says | Source(s) | One-line product implication |
|---|--------------|------------------------|------------|------------------------------|
| 1 | **Visible responsiveness (fix the first report)** | Users whose first FixMyStreet report was fixed were **~54% more likely** to file a second; first-experience responsiveness predicts *all* future reporting. OECD 2026: only ~42% think services improve if people complain — that expectation *is* the trust gap. | [Sjöberg/Mellon/Peixoto — Effect of Government Responsiveness (FixMyStreet n=399,364)](https://research.mysociety.org/html/government-responsiveness/); [OECD Trust Survey 2026, Ch.3](https://www.oecd.org/en/publications/oecd-survey-on-drivers-of-trust-in-public-institutions-2026-results_9eb63fec-en/full-report/day-to-day-interactions-with-public-institutions-and-their-implications-for-trust_a84f7740.html) | Show "time-to-first-response" on every complaint and celebrate the first fix; design the demo around closing the loop live. |
| 2 | **End-to-end status transparency** | UNGP Principle 31(e): keep parties informed of progress *and* publish aggregate performance. World Bank: "meticulous logging of status is best practice … to achieve transparency and measure performance." OGP review: systems that deal with complaints in secret face no pressure to resolve them. | [UN Guiding Principles, Principle 31 (PDF)](https://www.ohchr.org/sites/default/files/documents/publications/guidingprinciplesbusinesshr_en.pdf); [OHCHR Interpretive Guide Q66 (two dimensions of transparency)](https://www.ohchr.org/sites/default/files/2024-11/access-to-remedy-bhr-interpretive-guide-en.pdf); [World Bank GRS survey of focal points](https://openknowledge.worldbank.org/server/api/core/bitstreams/b7596fa3-3205-5912-a533-514595a95e99/content); [OGP Lit Review: GRMs in the Public Sector](https://www.opengovpartnership.org/wp-content/uploads/2022/05/Grievance-Redress-Mechanisms-in-the-Public-Sector-A-Literature-Review.pdf) | Public per-case timeline (Submitted → Acknowledged → In-progress → Resolved) + public aggregate dashboard; no login needed to verify. |
| 3 | **Predictability: known procedure + timeframes** | UNGP 31(c): "clear and known procedure with indicative timeframe for each stage." India's CPGRAMS cut the mandated window 30→21 days and publishes pendency vs. timeline; GRAI scores ministries on % resolved *within timeline*. | [UNGP 31(c)](https://www.ohchr.org/sites/default/files/documents/publications/guidingprinciplesbusinesshr_en.pdf); [CPGRAMS Annual Report 2024 (PDF)](https://darpg.gov.in/sites/default/files/CPGRAMS_Annual_Report_2024.pdf); [DARPG Monthly Report Aug 2026 (GRAI formulae)](https://www.darpg.gov.in/static/uploads/2026/09/8bfb5dce0774769ba9590b7b6c5ad9f0.pdf) | Hard-code + display SLA per category (e.g. hostel 7d, academic 14d); every complaint shows deadline countdown and breach flag. |
| 4 | **Accountable ownership (named role, not black box)** | World Bank: #1 bottleneck is *no dedicated person/budget* for the mechanism (41% no dedicated budget, 38% no focal point). FixMyStreet-for-councils value came from routing to the *right owner* automatically. | [World Bank Insights into Grievance Mechanisms (Box 1, Figs 2/19)](https://openknowledge.worldbank.org/server/api/core/bitstreams/b7596fa3-3205-5912-a533-514595a95e99/content); [Nesta: FixMyStreet case study ("won't need to know which department")](https://www.nesta.org.uk/feature/civic-exchange/fixmystreet/) | On-chain `assignedRole` + actor address on every transition; "owned by Hostel Warden since <date>" — never "pending with admin." |
| 5 | **Low-friction, mobile-first, multilingual entry** | Barriers most cited: translations/local languages, illiteracy, low tech penetration, login gates. Canberra FMS critique: forced accounts + geolocation failures *deter reporting and misroute 40%*. GOV.UK: succeed first time with minimum help; start with location, not identity. | [World Bank GRS survey (accessibility)](https://openknowledge.worldbank.org/server/api/core/bitstreams/b7596fa3-3205-5912-a533-514595a95e99/content); [ACT FixMyStreet inquiry submission](https://www.parliament.act.gov.au/__data/assets/pdf_file/0008/2911067/Submission-033-Ian-Diversi-18-July-2025_Redacted.pdf); [GOV.UK Service Manual #4 – simple to use](https://www.gov.uk/service-manual/service-standard/point-4-make-the-service-simple-to-use) | 3-field form (category → location → description + optional photo hash); case number as receipt; no wallet jargon on the filing screen. |
| 6 | **Safety: anonymity option + non-retaliation guarantee** | Fear of retaliation is the dominant reason for *not* complaining (Bangladesh field study: zero aggrieved seekers willing to complain; "prefer harassment to complaint"). UNGP 31(b): safe, free access; assess retaliation risk. EDPB/ICO: public chains need explicit design for this. | [Bangladesh GRS field study (fear of reprisal)](https://dspace.bpatc.org.bd/bitstream/handle/1200/546/Grievance%20Redress%20System.pdf); [OHCHR ARP note on meeting effectiveness criteria (anonymity/confidentiality)](https://www.ohchr.org/sites/default/files/2022-01/arp-note-meeting-effectiveness-criteria.pdf); [EDPB Guidelines 02/2025 on blockchain & personal data](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf) | Offer pseudonymous filing (case PIN, not name, on public view); keep identity off-chain; state the retaliation policy + who can see what, in plain language. |
| 7 | **Two-way feedback loop, not fire-and-forget** | Indonesia LAPOR!: reporter can reply, dispute, and case stays open until *proven* handled; auto-closure only after 10d silence. CPGRAMS runs a Feedback Call Centre + satisfaction % as a GRAI dimension (weight 0.30). FixMyStreet sends post-fix questionnaires. | [OECD Serving Citizens 2026 Box 7.3 – SP4N-LAPOR!](https://www.oecd.org/en/publications/serving-citizens-2026_ecaa9c7e-en/full-report/measurement-engagement-improvement_8a5e3517.html); [CPGRAMS Monthly Report May 2026 (Feedback Call Centre)](https://www.darpg.gov.in/static/uploads/2026/07/3a2d46d2737bac7ab1b1dc.pdf) | Requester confirm/reopen button ("Is this really fixed?"); satisfaction signal feeds the public resolution-rate metric. |
| 8 | **Proof of resolution, not just "closed"** | Top citizen complaint about civic portals: "opaque closures without crew notes or corrective-action proof"; delayed emails that don't match reality. NIST: tamper-evidence means nothing without *what* was attested. | [ACT FMS inquiry (§1.7/§3.6 opaque closure, delayed email)](https://www.parliament.act.gov.au/__data/assets/pdf_file/0008/2911067/Submission-033-Ian-Diversi-18-July-2025_Redacted.pdf); [NIST IR 8202 – tamper-evident ledger](https://nvlpubs.nist.gov/nistpubs/ir/2018/nist.ir.8202.pdf) | Resolution must attach evidence hash + note + resolver identity; "Resolved" without evidence hash renders as *unverified* in UI. |
| 9 | **Published performance data (aggregates, not anecdotes)** | UNGP 31(e)+(g) + OECD Ombudsman study: publish casebooks/aggregates (Irish Ombudsman quarterly casebook, 2,500 subscribers) while protecting privacy; CPGRAMS Tree Dashboard + GRAI exist precisely to create external pressure. | [OECD Role of Ombudsman Institutions in Open Government](https://www.oecd.org/content/dam/oecd/en/publications/reports/2018/12/the-role-of-ombudsman-institutions-in-open-government_d2bfed7353965f-en.pdf); [CPGRAMS G2G study / Tree Dashboard](https://www.darpg.gov.in/static/uploads/2026/06/1976607cd8f0f7236545e59cd38ff.pdf) | Public dashboard of the 6 metrics below, computed from events, with category/backlog heatmap. No login, no spin. |
| 10 | **Continuous learning (recurrence analysis)** | UNGP 31(g): log frequency/patterns/causes to *prevent* future harm, not just clear tickets. CPGRAMS uses AI categorisation + geographic/root-cause analysis; GRAI penalises bad categorisation. | [UNGP 31(g)](https://www.ohchr.org/sites/default/files/documents/publications/guidingprinciplesbusinesshr_en.pdf); [CPGRAMS Annual Report 2024 – IGMS 2.0 / root-cause analytics](https://darpg.gov.in/sites/default/files/CPGRAMS_Annual_Report_2024.pdf) | "Recurrence by location/category" panel (e.g. Block-C water ×5 in 30d) → escalate to systemic issue; show it in demo as the admin insight. |

**Adoption-failure synthesis (why systems die):** complex forms + forced login (Canberra), no feedback ("black hole"), fear of retaliation (Bangladesh/World Bank FCS), unclear ownership (no focal point), no visible proof of fix, and wiped/discontinuous history (Canberra 2021 data wipe destroyed trust). Design antidotes are rows 1/5/6/4/8 above. Sources: same as rows 5, 6, 4 + [Politics of Complaint lit review](https://accountabilityresearch.org/wp-content/uploads/2023/06/The-politics-of-complaint-a-review-of-the-literature-on-grievance-mechanisms-in-the-global-South.pdf).

---

## B. 6 metrics worth showing (exact on-chain formulae)

Assumed minimal events (all with `block.timestamp`-derived `t`):
- `ComplaintFiled(id, category, locationHash, t_filed, slaDays)`
- `Acknowledged(id, t_ack, actorRole)`
- `StatusChanged(id, from, to, t, actorRole)` where `to ∈ {InProgress, Resolved, Reopened, Escalated, Closed}`
- `ResolutionConfirmed(id, t_confirmed, evidenceHash)` (resolver attestation)
- `FeedbackGiven(id, satisfied: bool, t)`

All metrics are pure functions of events — recomputable by anyone running `eth_getLogs` / a verifier script. No off-chain DB needed.

| # | Metric (public-safe) | Exact formula (from events) | Why it signals health | Demo note |
|---|----------------------|-----------------------------|----------------------|-----------|
| M1 | **Time-to-first-response (median, hours)** | For each `id`: `TTFR = t_firstAckOrProgress − t_filed` where `t_firstAckOrProgress = min(t_ack, t_StatusChanged→InProgress)`. Report `median(TTFR)` over trailing N (e.g. 30d), plus % with `TTFR ≤ 48h`. | OECD/CPGRAMS core responsiveness proxy; predicts reuse (driver #1). | Show live: file → acknowledge in demo, TTFR drops in real time. |
| M2 | **Resolution time (median, days) + % within SLA** | `TTR = t_firstResolved − t_filed` (first `to=Resolved`). `withinSLA = TTR ≤ slaDays`. Report `median(TTR)` and `Σ(withinSLA)/Σ(filed)` per category. CPGRAMS GRAI uses identical construction (`c/(a+b)×100` within 21d). | The headline accountability number; SLA-breach is the "cannot hide delay" proof. | Colour breaches red; architect can verify `t` deltas on Etherscan-equivalent. |
| M3 | **Backlog & aging (open + overdue)** | `open = filed − resolved(current status ≠ Resolved/Closed)`; `overdue = open WHERE now − t_filed > slaDays`; `agingBuckets = {<7d, 7–21d, >21d}`. Also `oldestOpen = max(now − t_filed)`. | What Canberra hid and CPGRAMS publishes (pendency, GRO-wise overdue). Secrecy about backlog = distrust. | Backlog heatmap by hostel/block is the most demo-legible "health" view. |
| M4 | **Resolution rate (verified)** | `verifiedResolved = count(ids with ResolutionConfirmed + evidenceHash ≠ 0)`; `rate = verifiedResolved / filed` (trailing window). *Unverified* `StatusChanged→Resolved` without evidence counts separately and is labelled as such. | Distinguishes real proof (driver #8) from "closed" theatre; mirrors CPGRAMS "ATR within timeline" discipline. | Toggle "show unverified" — judge sees the honesty mechanism. |
| M5 | **Reopen / appeal rate (quality signal)** | `reopenRate = count(ids with ≥1 to=Reopened after Resolved) / count(everResolved)`. Complement: `satisfaction% = satisfied / feedbackGiven` (off-chain-signed or on-chain attestation; label source). GRAI weights appeals-filed (negative) + satisfied-remarks (positive). | Low reopen + high satisfaction = quality; high reopen = gaming/hollow closure detector. | Reopen live in demo ("not actually fixed") — shows loop (driver #7). |
| M6 | **Recurrence by category×location (systemic-issue detector)** | For window W: `recurrenceCount = count(ids GROUP BY category, locationHash)`; flag `hotspot WHERE count ≥ k (e.g. 3) in W`. Rate: `repeatShare = filings in hotspots / all filings`. | UNGP 31(g) continuous learning; CPGRAMS root-cause analysis. Turns tickets into prevention. | "Block C water: 5th filing in 30d → suggest systemic fix" card. |

**What NOT to publish publicly:** complainant identity, exact room/full text PII, individual staff names (use roles), per-person performance shaming. Publish aggregates + per-case *role* audit trail; gate *content* detail by role (see §C).

---

## C. Transparency vs privacy: what a public chain CANNOT do (and honest design)

**Governing rule (EDPB/ICO/NIST):** never put readable personal data on a public ledger; store at most a salted/keyed hash, commitment, or pointer, with content off-chain. Unsalted hashes of small-domain data (names, room nos.) are reversible and do NOT protect privacy. Erasure on-chain is *functional* (delete off-chain + key) not physical.

Key references: [EDPB Guidelines 02/2025 §§49–56](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf); [ICO: How data-protection law applies to blockchains (off-chain + null pointer pattern)](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/distributed-ledger-technologies/how-does-data-protection-law-apply-to-blockchains); [NIST IR 8202 (only "CR", no delete; fake-data-input problem)](https://nvlpubs.nist.gov/nistpubs/ir/2018/nist.ir.8202.pdf).

| Practical pattern | Implementation in this dApp |
|---|---|
| Case numbers + salted hashes on-chain; text/photos off-chain (college server/IPFS-private) with hash anchor | `ComplaintFiled` stores `contentHash = keccak256(salt ‖ canonicalContent)`; salt held by filer + server; verification = recompute + compare. |
| Role-based visibility | Public: status, timestamps, actor *role*, evidence hash, aggregates. Restricted (server ACL): full text, identity, photos. Never infer "private because blockchain." |
| Redaction honesty | If content must change, append a new `StatusChanged`/correction event; never claim the old event was deleted — show supersession (NIST "deprecate, not delete"). |
| Anonymity option | Pseudonymous filing via fresh address + case PIN; warn that timing/metadata can still link (voting-privacy literature); offer in-person/assisted channel as alternative (UNGP accessibility). |
| Retention statement | Publish what lives forever (hashes, transitions) vs. what can be erased (off-chain content + salts/keys) — one paragraph in UI footer. Architects respect this candour. |

### Credible-blockchain-claims table (claim | true here? | how to prove in demo)

| Claim | True here? | How to prove it live (30–60s each) |
|---|---|---|
| **Tamper-evident audit trail** — any edit to history is detectable | ✅ Yes, if hash-chained events + hash-anchored content | Tamper demo: alter an off-chain note → `verifyComplaint(id)` fails; show `prevHash` linkage + block timestamps. Cite [NIST IR 8202](https://nvlpubs.nist.gov/nistpubs/ir/2018/nist.ir.8202.pdf) + [Burri et al. e-CoC ledger](https://www.sciencedirect.com/science/article/abs/pii/S2666281720300780). |
| **Public verifiability without trusting the server** — anyone can recompute metrics | ✅ Yes (events are the source of truth) | Hand judge a 20-line verifier script / Etherscan link: replays `ComplaintFiled/Acknowledged/StatusChanged` → reproduces M1–M4. No admin API involved. |
| **Role transparency** — who (which authority) acted, when | ✅ Yes | Filter timeline by `actorRole`; show RBAC reverts for unauthorised transitions (only Warden can `Resolve` hostel cases). |
| **Censorship resistance (weak, honest form)** — a filed complaint cannot be silently erased | ⚠️ Partially — permissioned deployment means college runs nodes; guarantee is *tamper-evidence + public mirroring*, not permissionless censorship-proof | State honestly: "Single-college chain can halt; but it cannot rewrite without detection *if* logs are mirrored." Show second read-only mirror / exported log hash. Do not claim Ethereum-grade liveness. |
| Timestamps prove *when it really happened* | ⚠️ Only "when recorded on-chain" (block time), not wall-clock truth of the physical fix | Say so explicitly; evidence hash + photo + confirmer role is the truth bridge, not the timestamp alone (NIST "fake data input" caveat). |
| Blockchain makes data *true* / prevents false complaints | ❌ No — garbage-in problem is fundamental | Say it before the judge does. Mitigation shown: quorum/duplicate-join, evidence requirement, reopen penalty for false closure — process, not chain magic. |
| Privacy because "it's blockchain" | ❌ Opposite — public = less private by default | Show the hash-only design + EDPB off-chain pattern; disclose residual hash-as-personal-data risk. This honesty wins architect trust. |

---

## D. 5 differentiators, ranked by (demo impact ÷ effort)

| Rank | Differentiator | Why it wins | Effort | Demo beat (script) |
|---|---|---|---|---|
| **1** | **Live tamper-evidence proof ("try to cheat me")** — `verify(id)` button + "tamper simulator" | Only blockchain-native wow that survives architect scrutiny; maps to NIST tamper-evident definition. No competitor below does it. | S (view fn + hash compare + tiny UI) | File → resolve → click Verify ✅ → flip one off-chain byte → Verify ❌ + red banner. 45 seconds. |
| **2** | **Public SLA countdown + breach engine from events** | Turns abstract "transparency" into a ticking clock the college cannot hide; directly implements CPGRAMS/GRAI + UNGP predictability. | S (slaDays in event + frontend clock + M2/M3) | Two complaints side-by-side: one acknowledged in 2h, one breached at 22d — dashboard auto-flags overdue. |
| **3** | **Evidence-gated resolution + requester reopen** | Kills "opaque closure" (the #1 portal complaint in Canberra/FMS critiques); creates the feedback loop OECD/CPGRAMS reward. | M (evidenceHash required in `resolve()`, `reopen()` transition, feedback event) | Resolve without evidence → revert. Resolve with photo-hash → requester clicks "Not fixed" → status flips + reopen-rate ticks up. |
| **4** | **Role-bound transitions (RBAC on-chain, not in frontend)** | Proves "ownership" (World Bank bottleneck) is enforced, not promised; trivially testable by judge (call from wrong account → revert). | S–M (modifiers + tests) | Attempt warden-action from student account → revert; timeline shows *role* of each actor. |
| **5** | **Recurrence / hotspot insight ("from tickets to prevention")** | Only entry that shows *learning* (UNGP 31(g)); reframes dApp from CRUD to governance tool; CPGRAMS-analogous analytics. | M (group-by query over events + card UI) | Seed 5 water complaints in Block C → hotspot card appears: "5× in 30d — recommend systemic fix." |

Honourable mention (cheap, high-trust): case-number receipt + portable verification link (GOV.UK "succeed first time" + FixMyStreet shareability).

---

## E. 5 hype traps to avoid (and what to say when asked)

| Trap | Why it hurts here | Say instead |
|---|---|---|
| **1. Complaint NFTs / token rewards for filing** | Incentivises spam; WSJ/ACM evidence: verification + trade-volume gaming follows rewards; college has no economy to back the token. Every student-chain scan found engagement gimmicks, none solved resolution. | "We reward *resolution*, not filing — with public SLA stats, not tokens." |
| **2. DAO voting on each complaint's fate** | Voter apathy + plutocracy + coercion/privacy failure; voting literature: ballot secrecy vs. verifiability tradeoff is unsolved for open electorates; slow and gameable for maintenance tickets. Urbexium-style quadratic voting is the classic hackathon overreach. | "Voting is for *validating recurrence*, not adjudicating leaks. Adjudication stays with accountable roles (UNGP legitimacy)." |
| **3. "AI auto-resolves complaints" / autonomous payouts** | AI miscategorisation is a GRAI *penalty* indicator; auto-closure without human proof is exactly the "opaque closure" users distrust; liability for wrong auto-action. | "AI assists triage/routing suggestions only; every resolution needs human role + evidence hash." |
| **4. "Fully anonymous + fully transparent" simultaneously** | Timing/address linkage breaks naïve anonymity; promising both destroys credibility with any security judge. EDPB: hashes are still personal data; key destruction ≠ erasure if linkable. | "Pseudonymous public layer + confidential content layer; here's the residual-risk note." |
| **5. "Web3 Uber / multi-chain / drone verification" future-roadmap bingo** | Signals no threat model; each extra chain (Optimism+Shardeum+FHE in one student build) multiplies trusted parties without improving the core guarantee. Judges read it as insecurity about the core. | One chain, one guarantee, verified live. Roadmap = assisted filing (CSC-style kiosk), multilingual templates, satisfaction loop — borrowed from CPGRAMS, not CoinDesk. |

---

## Competitive scan: 5 student/hackathon complaint dApps and what they lacked

| Project | What it is | What it lacked (lesson for us) |
|---|---|---|
| [Blockcomplaint (adarshswaminath, Foundry/React)](https://github.com/adarshswaminath/Blockcomplaint) | Complaint registration + pending→resolved, wallet-gated status change, admin panel (total/last-responded/respond). | No SLA/deadline, no evidence gate (any update = "resolved"), plaintext description on-chain (privacy fail), no public metrics, no reopen/verification. *Beat by D-2 + D-3 + §C.* |
| [OpenComplaintNetwork (upperwal, Truffle/Node)](https://github.com/upperwal/OpenComplaintNetwork) | Decentralised civil+criminal complaints reaching "all police accounts," jurisdiction-free broadcast. | Broadcast ≠ accountability: no ownership/routing, no timelines, no role enforcement, no privacy design for sensitive reports. *Beat by D-4 + D-2.* |
| [Ekatra (MerkleLabsIn, Truffle)](https://github.com/MerkleLabsIn/ekatra) | Civic redressal on Ethereum (2018-era student scaffold; 2 commits). | Scaffold only: no status machine, no events-first design, no dashboard. Lesson: completeness + verifiability beats "on Ethereum" label. |
| [DigiComplaintHub (ETHIndia 2023, Scroll)](https://ethglobal.com/showcase/digicomplainthub-oe2z) / [JustAIce (ETHGlobal New Delhi, Sepolia+IPFS+staking)](https://ethglobal.com/showcase/justaice-qe052) | "Tag authorities, public visibility" / staking (0.001 ETH) + NFT evidence locker + role dashboards. | Staking-as-spam-filter excludes poor students; NFT-per-case adds cost without adding verifiability beyond a hash; in-memory role store (JustAIce) contradicts auditability. *Beat by D-1 (hash > NFT) + E-1.* |
| [Urbexium (ETH SF 2025, Base+Reactive+DAO+AI agents)](https://devfolio.co/projects/urbexium-50fa) / [GramPulse (Flutter/FHE+Optimism+Shardeum)](https://github.com/North-Of-Ordinary/grampulse-web3) | Full-stack "infra": AI triage, milestone payouts, quadratic DAO, FHE privacy, SLA contracts. | Maximal complexity, minimal provability: DAO votes for potholes (E-2), three-chain threat model, no live tamper demo path. Non-blockchain peers ([Digital Grievance CMS (MERN)](https://github.com/LAKSHMI-144/Digital-grievance-Redressal-CMS-), [Grievance.edu (JSP/Postgres)](https://github.com/PiyushTechie/Grievance-System)) actually ship cleaner RBAC/analytics — our edge must be *verifiability*, not feature count. |

**Positioning line for judges:** *"Everyone built filing. We built proof — proof of when, proof of who, proof of fix, and proof of delay."*

---

## Sources (core)

- UN Guiding Principles on Business & Human Rights, Principle 31 — https://www.ohchr.org/sites/default/files/documents/publications/guidingprinciplesbusinesshr_en.pdf
- OHCHR Interpretive Guide (Q57–Q67, transparency/learning) — https://www.ohchr.org/sites/default/files/2024-11/access-to-remedy-bhr-interpretive-guide-en.pdf
- OHCHR ARP note: Meeting the Effectiveness Criteria (anonymity/confidentiality) — https://www.ohchr.org/sites/default/files/2022-01/arp-note-meeting-effectiveness-criteria.pdf
- World Bank: Insights into Grievance Mechanisms (focal-points survey) — https://openknowledge.worldbank.org/server/api/core/bitstreams/b7596fa3-3205-5912-a533-514595a95e99/content
- World Bank GRS portal + FY23–FY25 annual reports — https://www.worldbank.org/en/projects-operations/products-and-services/grievance-redress-service
- OGP Literature Review: GRMs in the Public Sector (citizen capacity / state capacity / proactive transparency) — https://www.opengovpartnership.org/wp-content/uploads/2022/05/Grievance-Redress-Mechanisms-in-the-Public-Sector-A-Literature-Review.pdf
- Accountability Research: Politics of Complaint — https://accountabilityresearch.org/wp-content/uploads/2023/06/The-politics-of-complaint-a-review-of-the-literature-on-grievance-mechanisms-in-the-global-South.pdf
- OECD Trust Survey 2026 + Serving Citizens 2026 (Box 7.3 LAPOR!, Ch.1/3) — https://www.oecd.org/en/publications/serving-citizens-2026_ecaa9c7e-en/full-report/measurement-engagement-improvement_8a5e3517.html
- OECD: Role of Ombudsman Institutions in Open Government — https://www.oecd.org/content/dam/oecd/en/publications/reports/2018/12/the-role-of-ombudsman-institutions-in-open-government_d2bfed7353965f-en.pdf
- OECD Public Integrity Handbook Ch.12 (complaint handling) — https://www.oecd.org/content/dam/oecd/en/publications/reports/2020/05/oecd-public-integrity-handbook_598692a5/ac8ed8e8-en.pdf
- GOV.UK Service Manual + Standard #4/#9/#10/#14 — https://www.gov.uk/service-manual ; https://www.gov.uk/service-manual/service-standard/point-4-make-the-service-simple-to-use
- mySociety: Effect of Government Responsiveness (54% finding, n=399,364) — https://research.mysociety.org/html/government-responsiveness/
- Nesta: FixMyStreet feature (start with location; transparency) — https://www.nesta.org.uk/feature/civic-exchange/fixmystreet/
- FixMyStreet data-understanding caveats — https://www.fixmystreet.com/about/understanding-report-data
- ACT Legislative Assembly FMS inquiry submission (login friction, opaque closure, backlog) — https://www.parliament.act.gov.au/__data/assets/pdf_file/0008/2911067/Submission-033-Ian-Diversi-18-July-2025_Redacted.pdf
- CPGRAMS Annual Report 2024 + Monthly Reports + G2G study (GRAI weights, 21-day SLA, feedback centre, Tree Dashboard) — https://darpg.gov.in/sites/default/files/CPGRAMS_Annual_Report_2024.pdf ; https://www.darpg.gov.in/static/uploads/2026/09/8bfb5dce0774769ba9590b7b6c5ad9f0.pdf
- EDPB Guidelines 02/2025 on blockchain & personal data — https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf
- ICO: How data-protection law applies to blockchains — https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/distributed-ledger-technologies/how-does-data-protection-law-apply-to-blockchains
- NIST IR 8202 Blockchain Technology Overview (tamper-evident, CR-only, fake-data-input) — https://nvlpubs.nist.gov/nistpubs/ir/2018/nist.ir.8202.pdf
- Burri et al., Chronological e-CoC ledger on blockchain — https://www.sciencedirect.com/science/article/abs/pii/S2666281720300780
- Bangladesh GRS field study (fear of reprisal) — https://dspace.bpatc.org.bd/bitstream/handle/1200/546/Grievance%20Redress%20System.pdf

---

*Author: Explorer subagent — research only, no implementation. Cross-check SLA constants and event names against `contracts/` before building dashboard.*
