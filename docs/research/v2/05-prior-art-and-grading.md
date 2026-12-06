# Prior Art & Grading — Case Study 9 (Complaint Management on Blockchain)

Date: 2026-12-06 | Track: research v2 | Audience: student case-study team (<2-day build, top-2 prize goal, judged by industry security/blockchain architect)
Repo root: `C:\Users\athma\OneDrive\Desktop\my projects\bms_blockchain_seminar\casestudy_cca`

Required contract surface (from case-study brief): `submitComplaint / updateStatus / getComplaint / closeComplaint` + bonus features. Status changes recorded on-chain for transparent tracking; staff update status.

> Method note: GitHub code-pattern search (`submitComplaint`, `fileComplaint`, `ComplaintStatus`, `grievance` in Solidity) returned no literal hits — these exact identifiers are not established conventions. Prior-art discovery therefore used repo/topic search + web search + direct README reads (URLs below). Star counts quoted as observed Dec 2026; most student complaint-DApps have ~0–few stars, which is itself a finding.

---

## 1. Prior art: open-source complaint / grievance / issue-tracker DApps

### 1.1 Comparison table

| Repo (URL) | Stars / activity (Dec 2026) | Stack | Contract design (as documented) | Tests / verification | License | Notable flaws → lesson |
|---|---|---|---|---|---|---|
| AdityaKumar41 / Decentralize-Complaint-System — https://github.com/AdityaKumar41/Decentralize-Complaint-System | Low (student repo, no star count displayed prominently) | Hardhat + Node + Ethers.js, `ComplaintManagementSystem.sol` | `submitComplaint(description, publicKey)`, `resolveComplaint(id)`, `getComplaint(id)` | Single example Mocha/Chai test in README; deployment script targets deprecated Rinkeby; ABI left as `// Add your contract ABI here` placeholder | MIT | **Avoid:** dead-network config (Rinkeby sunset), placeholder ABI, README-as-code rather than real code. **Learn:** minimal 3-function surface is enough for a demo — match our 4 required functions and actually implement them. |
| shettysaikumar20 / decentralized-complaint-management-system (DCMS) — https://github.com/shettysaikumar20/decentralized-complaint-management-system | Student repo, recent | Solidity `ComplaintLogic.sol` + Express/Web3.js middleware + React/Vite; Ganache + IPFS/Pinata + local-disk fallback | Rich struct (`id, citizenAddress, citizenEmail, title, category, severity, location, description, evidence=IPFS CID, Status{Pending,InProgress,Resolved,Rejected}, timestamp, resolutionRemarks, isConfirmedResolved, isPublic`); `submitComplaint`, `updateComplaintStatus` (`onlyAdmin`), `confirmResolution`, `rejectResolution` (re-opens to InProgress) | No test suite documented; Ganache + `simulated_ledger.json` fallback | Not stated | **Avoid:** PII on-chain (`citizenEmail` stored in struct — see §4), simulated ledger fallback undermines "blockchain" claim, `start_app.bat` fragility. **Learn (best model in set):** two-party close loop (authority resolves → citizen confirms/rejects), IPFS CID for evidence instead of raw text, status enum + events + StatusTracker timeline UI. Copy the *pattern*, fix the PII flaw. |
| WAZIR77 / BLOCKCHAIN-BASED-COMPLAINT-REGISTRATION-SYSTEM (BCRS) — https://github.com/WAZIR77/BLOCKCHAIN-BASED-COMPLAINT-REGISTRATION-SYSTEM | Student repo | Solidity `Complaint` (0.8.19) on Polygon Amoy (80002) + React/Vite/Tailwind/DaisyUI + Thirdweb SDK; Remix deploy path | `Register`, `Search(address)`, `UpdateStatus()` toggle, `Respond(id, response)`, `TransferOwner`, `TotalCompalints/TotalStatusUpdate/LastRespondedComplaint`, `getComplaint(id)` | Live Amoy deployment + full beginner README; no automated tests documented; Thirdweb client-ID optional | Not stated | **Avoid:** one-complaint-per-wallet (`userComplaint` mapping overwrites on re-register), `UpdateStatus` as a blind Pending↔Resolved toggle with no transition rules, owner-only admin (single point of control), PII fields (Name/Email/Address/Mobile) submitted on-chain. **Learn:** best *demo-ability* in set — network banner + chain-ID guard, copy-paste Remix deploy guide, Search-by-address page, admin metrics dashboard. Copy its UX polish, not its contract. |
| adarshswaminath / Blockcomplaint — https://github.com/adarshswaminath/Blockcomplaint | Low (student) | React + Tailwind + Solidity + Foundry | Register with description/category/date; user-side Pending→Resolved update; owner-gated admin panel (totals, last-responded, respond, status-updated list); `Search` by wallet | Foundry stack but no tests shown | Not stated | **Avoid:** complainant (not staff) closes own complaint — inverted authority vs. our brief (staff updates status); "blockchain = secure/tamper-proof" asserted without threat model. **Learn:** Foundry is the fastest path to real tests + gas reports for a <2-day build (see §3). |
| ravivats / ethereum-complaint-dapp — https://github.com/ravivats/ethereum-complaint-dapp | 0 stars / 1 watcher / 0 forks | Solidity `Voting.sol` + JS/web3.js single page | Anonymous complaints + upvoting | No tests; committed `node_modules`; single-file DApp | Not stated | **Avoid:** everything about repo hygiene (vendored deps, no tests, no deploy notes). **Learn (one idea worth stealing):** upvote/priority signal as a *cheap* bonus feature — but keep it off the core state machine. |
| upperwal / OpenComplaintNetwork (OCN) — https://github.com/upperwal/OpenComplaintNetwork | Older (Truffle era), low activity | Node + Truffle + lite-server; Solidity contracts in `src/truffle-contract` | Citizen + police-station accounts, admin holds access/control; complaint auto-generates registration ID; peer-help + reward sketch | Demo video (YouTube `Rw6KoLND9tc`), `OCN.pdf` block diagram; Truffle Develop flow; no tests documented | Not stated | **Avoid:** Truffle stack is stale in 2026 (Hardhat/Foundry expected), "reward via same network" introduces token economics with no design, jurisdictional claims unimplemented. **Learn:** multi-stakeholder framing (citizen / station / admin) maps well to college (student / staff / admin) — adopt the role table, not the tech. |
| Pratham-1604 / ShikayatBlock — https://github.com/Pratham-1604/ShikayatBlock | Student/hackathon (~2023–24), low stars | Solidity (Sepolia) + React + Express + Python/Flask mini-server (LLM) + Twilio + Hardhat + Palm API | Encrypted off-chain data + on-chain hashes; auto priority + complaint-type detection (LLM); traceable hashed updates; 2FA; multilingual UI (EN/HI) | Screenshots-heavy; no test evidence | Not stated | **Avoid:** LLM auto-priority + SMS + 2FA + ZK + voting + fake-request detection = feature-bloat wishlist (Future Scope admits none is done). **Learn:** strongest *bonus-feature menu* in set — but pick ONE (hash-verified text or priority label), not five. Its "hash on-chain, text off-chain" split is exactly the privacy pattern a security architect rewards (see §3.2). |

Generic on-chain registry / issue-tracker contracts (for state-machine and event design, not complaint-specific): OpenZeppelin `AccessControl` (`DEFAULT_ADMIN_ROLE`, `grantRole/revokeRole`, `RoleGranted/RoleRevoked` events) is the reference for any grant/revoke demo — https://docs.openzeppelin.com/contracts/4.x/access-control ; EigenLabs event-design principles (index the right fields, emit on every state change) — https://www.eigenlabs.org/blog/principles-and-best-practices-to-design-solidity-events-in-ethereum-and-evm ; SolidityScan event guidance (emit for all business-critical transitions, frontend tracks changes) — https://blog.solidityscan.com/understanding-events-in-smart-contracts-26e8d50b3eef/ .

### 1.2 Cross-cutting lessons (what to copy / what to fix)

1. **Copy: tiny contract, rich events.** Every prior-art README converges on 3–6 functions. Winner move is 4 required functions + 2 events (`ComplaintSubmitted`, `ComplaintStatusChanged`) with indexed `id` + actor, plus a view layer — not a bigger contract.
2. **Copy: citizen-confirms-resolution loop (DCMS).** It is the only prior-art mechanism that proves "transparent tracking" rather than asserting it.
3. **Copy: BCRS demo engineering.** Chain-ID guard banner, Search page, admin metrics, Remix-or-Foundry deploy script that actually runs live in front of a judge.
4. **Fix everywhere: PII on-chain.** BCRS (name/email/address/mobile) and DCMS (`citizenEmail`) store personal data in calldata/storage. On a public chain `private` ≠ secret — anyone can read storage (SmartContractHacking, https://smartcontractshacking.com/attacks/sensitive-on-chain-data ; Fireblocks privacy problem, https://www.fireblocks.com/blog/blockchain-privacy-problem ; SCSFG exposed-data, https://scsfg.io/hackers/exposed-data/). Our design must store *hashes/IDs* on-chain and keep text/PII off-chain (hash-anchoring pattern: https://dev.to/solidus_network/the-chain-shouldnt-store-your-data-anchoring-proofs-not-data-1mif ; hash-vs-raw tradeoff: https://ethereum.stackexchange.com/questions/65488/saving-the-actual-data-vs-hash-of-the-data-which-one-is-better).
5. **Fix everywhere: no tests, no verification.** None of the six repos shows a passing suite + verified explorer link. That gap is the cheapest way to beat all of them (see Win Plan).
6. **Fix everywhere: single-owner admin.** BCRS/Blockcomplaint gate everything on `owner`. A security judge reads that as OWASP SC01 (access control = #1 risk, https://www.alchemy.com/overviews/smart-contract-security-best-practices ; https://scs.owasp.org/sctop10/). Minimal fix: `STAFF_ROLE` + grant/revoke + `onlyRole` + tests for unauthorized reverts.

---

## 2. What a winning student blockchain case study contains

Synthesized from hackathon rubric sources (AngelHack criteria/weights/scorecard — https://angelhack.com/blog/hackathon-judging-criteria/ ; RiseIn Web3 rubrics — https://www.risein.com/guide/hackathon-judging-rubrics-guide ; Devpost judging guidance — https://info.devpost.com/blog/understanding-hackathon-submission-and-judging-criteria ; MapDev events rubric — https://mapdevents.com/hackathon-judging-criteria/ ; InnovationMode 9-criteria guide — https://theinnovationmode.com/hackathon-judging-criteria ; JetBrains judge-table notes — https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table). Mapping to *our* judge (security/blockchain architect, criteria: technical soundness, structure, formatting, consistency):

| Rubric criterion (weight analog) | What the judge rewards | Concrete artifact for Case Study 9 |
|---|---|---|
| Technical complexity / implementation (25–30%) | Core flow runs live on real data; sound architecture; error handling; team can explain every line | Live Sepolia/Amoy demo: submit → staff update → timeline → close; no mocks; custom errors + revert tests |
| Real-world impact / problem fit (15–25%) | Named user + specific pain, measurable change | "BMSIT&M hostel/maintenance desk: complaint → acknowledgement SLA → resolution proof" with actor table (student/staff/admin) |
| Security reasoning (our judge's core lens; maps to OWASP SC01/SC02/SC05 — https://www.alchemy.com/overviews/smart-contract-security-best-practices) | Least-privilege roles, input validation, state-machine invariants, honest trust assumptions | Threat-model table (asset/actor/mitigation), transition matrix, unauthorized-access negative tests, PII-split diagram |
| Testing & verification (part of technical soundness) | Unit + negative + (ideally) fuzz/fork; reproducible runs; verified source | Foundry/Hardhat suite with coverage %, `forge test` transcript, Etherscan verification link (why it matters: https://info.etherscan.com/how-to-verify-contracts/ ; https://www.quicknode.com/guides/ethereum-development/smart-contracts/different-ways-to-verify-smart-contract-code) |
| Structure / formatting / consistency (explicit in our brief) | Numbered headings, consistent terms/symbols, readable figures, references | IEEE-style report skeleton (§5), one glossary (Complaint vs Grievance vs Ticket — pick one), consistent `Status` enum naming in code + prose + diagrams |
| Creativity / differentiators (10–20%) | Fresh angle on a familiar idea, not feature count | ONE sharp angle: "audit-timeline-as-evidence" (event-sourced history anyone can replay) + honest limitations |
| Presentation / feasibility (10–20%) | Sharp demo, direct Q&A, credible next steps + acknowledged constraints | 5-min demo script (happy path + one rejected `updateStatus` revert + explorer timeline), limitations + enterprise-mapping appendix (permissioned-chain port) |

JetBrains' judge-table advice compresses to: *lead with the problem, show one thing working, make care visible* (https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table). AngelHack's warning applies directly: *a polished UI over hard-coded data scores below a plain UI on live data* (https://angelhack.com/blog/hackathon-judging-criteria/).

---

## 3. Differentiators: cheap to build, impressive to a security architect

Ranked by impact/effort for a <2-day build (impact = judge-visible points; effort = wall-clock for 2–4 students).

| # | Differentiator | Impact | Effort | Why it wins (source) |
|---|---|---|---|---|
| 1 | **Event-sourced audit timeline UI** — `ComplaintSubmitted / ComplaintStatusChanged / ComplaintClosed` with indexed `id`, actor, old→new status, timestamp, reason hash; frontend renders replayable history + explorer links | ★★★★★ | ~2–3 h | Directly proves "transparent tracking"; matches event best practice (emit on every state change: https://blog.solidityscan.com/understanding-events-in-smart-contracts-26e8d50b3eef/ ; https://www.eigenlabs.org/blog/principles-and-best-practices-to-design-solidity-events-in-ethereum-and-evm/). No prior-art repo does it end-to-end. |
| 2 | **On-chain vs off-chain privacy split, stated + enforced** — on-chain: `id, author, status, timestamps, textHash`; off-chain: full text/PII (demo JSON/local store); `textHash = keccak256(text)` verified in UI | ★★★★★ | ~2 h | Security architect's #1 check; fixes the universal prior-art flaw (§1.2.4). Cite hash-anchoring (https://dev.to/solidus_network/the-chain-shouldnt-store-your-data-anchoring-proofs-not-data-1mif) + `private`≠secret (https://smartcontractshacking.com/attacks/sensitive-on-chain-data). Costs little, signals senior thinking. |
| 3 | **Role-based access with grant/revoke demo** — OpenZeppelin `AccessControl`, `STAFF_ROLE`, `onlyRole`, `grantRole/revokeRole`, negative tests | ★★★★☆ | ~2 h | Answers OWASP SC01 head-on (https://www.alchemy.com/overviews/smart-contract-security-best-practices ; https://docs.openzeppelin.com/contracts/4.x/access-control). Beats every "owner does everything" prior-art repo with ~20 lines. |
| 4 | **Verified contract on Etherscan/Amoy explorer + README link** | ★★★★☆ | ~30–60 min | "Verification = transparency; users audit what they sign" (https://info.etherscan.com/how-to-verify-contracts/ ; https://www.quicknode.com/guides/ethereum-development/smart-contracts/different-ways-to-verify-smart-contract-code). Judges click it; unverified competitors look unfinished. |
| 5 | **State-machine rigor** — explicit transition matrix (e.g., Open→InProgress→Resolved→Closed; no Resolved→Open except via defined reopen; `closeComplaint` restricted), `InvalidTransition` custom error + tests for every illegal edge | ★★★★☆ | ~1–2 h | Business-logic flaws are OWASP SC02 (#2 risk). A one-table matrix + 4 negative tests reads as "architect-grade" for almost zero code. |
| 6 | **Gas notes (1 table, measured not claimed)** — `forge test --gas-report` or Hardhat gas table: submit vs update vs close; one sentence on why strings stay off-chain (SSTORE ≈ 20k gas/word; 1 KB string ≈ 640k gas: https://www.alchemy.com/overviews/solidity-gas-optimization ; https://rareskills.io/post/gas-optimization) | ★★★☆☆ | ~1 h | Shows engineering honesty; justifies the privacy split on cost as well as privacy grounds. |
| 7 | **Threat-model table (5–7 rows)** — spoofed staff, replayed status, PII leak, front-running priority, lost admin key; each with mitigation + residual risk | ★★★★☆ | ~1 h (writing) | Alchemy 2026 checklist structure (code / keys / data / incident plan: https://www.alchemy.com/overviews/smart-contract-security-best-practices). Highest "care visibility" per minute. |
| 8 | **Test coverage badge + transcript** — happy path, access, transitions, input validation (empty text, bad id); `forge coverage` or Hardhat coverage % | ★★★★☆ | ~3–4 h | No prior-art repo has it; rubric "handles edge cases" anchor (https://angelhack.com/blog/hackathon-judging-criteria/). Single biggest technical-soundness signal. |
| 9 | Status dashboard with filters (by status/assignee) | ★★★☆☆ | ~2 h | Good demo value (BCRS/DCMS both have it) but expected, not differentiating. Build only after 1–5. |
| 10 | Upvotes / AI priority / SMS / ZK / token rewards | ★★☆☆☆ | 4 h–∞ | Gimmick tier for <2 days (ShikayatBlock's wishlist proves the trap). Skip or stub as "future work" with one honest paragraph. |

---

## 4. Anti-patterns that lose points (with our-judge lens)

1. **PII on-chain** (names, emails, phones, long descriptions in storage). Public ledger + eternal retention = privacy failure; `private` variables are readable (https://smartcontractshacking.com/attacks/sensitive-on-chain-data ; https://scsfg.io/hackers/exposed-data). → Store hashes/IDs; keep PII off-chain; say so explicitly.
2. **Over-claiming** ("tamper-proof", "fully decentralized", "military-grade", "zero-trust") without a trust-assumption section. Architects deduct for every unqualified absolute. → Replace with "tamper-*evident* under stated assumptions (single-chain finality, key custody…)".
3. **Single-owner admin / `tx.origin` auth / missing access tests.** OWASP SC01 top risk (https://www.alchemy.com/overviews/smart-contract-security-best-practices ; https://scs.owasp.org/sctop10/); `tx.origin` phishing vector. → `AccessControl` + `msg.sender` + negative tests.
4. **No tests / placeholder code / dead-network configs.** Prior-art failure mode (Rinkeby configs, `// Add ABI here`, vendored `node_modules`). → One runnable `test/` dir + CI or transcript beats ten stub features.
5. **Broken transitions** (anyone can close; Resolved→Open silently; toggle with no rules like BCRS `UpdateStatus`). → Transition matrix + custom errors + tests.
6. **No verification, no explorer links.** Unverifiable bytecode = ungradable claims (https://info.etherscan.com/how-to-verify-contracts/). → Verify on Sepolia/Amoy; link address + tx hashes in report appendix.
7. **Copied tutorial without understanding** (cannot explain `why` in Q&A — AngelHack's "team understanding" sub-criterion). → Every diagram must match the deployed code; rehearse "why hash, why role, why event" answers.
8. **Feature bloat that doesn't work** (LLM + SMS + ZK + voting in 2 days). Rubric penalizes mocked flows (https://angelhack.com/blog/hackathon-judging-criteria/). → Ship 4 functions + timeline + roles + tests; relegate the rest to a ranked Future Work list.
9. **Inconsistent report** (Complaint/grievance/ticket/status names differ between code, diagrams, prose; unnumbered figures; missing references). Our brief grades this explicitly. → Glossary + naming pass + IEEE-style structure (§5).

---

## 5. Report structure expectations

Typical academic project/case-study report skeleton (IEEE-flavored; cross-checked across LPU IEEE guidelines — https://www.studocu.com/in/document/lovely-professional-university/enviormental-chemistry/ieee-project-report-format-guidelines/148823854 ; Scribbr IEEE format — https://www.scribbr.com/ieee/ieee-paper-format/ ; Purdue OWL IEEE — https://owl.purdue.edu/owl/research_and_citation/ieee_style/ieee_general_format.html ; Reading libguide on structuring reports — https://libguides.reading.ac.uk/reports/structuring ; FileMakr final-year format — https://www.filemakr.com/blog/how-to-write-final-year-project-report ; LeMeniz format guide — https://www.lemenizinfotech.com/final-year-project-report-format/):

1. **Title + Abstract (≈150–200 words)** — problem, approach, what was built/tested, one-line result + limitation.
2. **Introduction** — context (campus grievance handling today), problem statement, objectives (4 required functions + transparency goal), scope/non-goals, report roadmap.
3. **Literature / Background & Prior Art** — the §1 table compressed (3–5 repos + OpenZeppelin AccessControl + Etherscan verification practice); gap statement (PII, no tests, single-owner) that our design answers.
4. **Requirements & Design** — actors/roles, use cases, architecture diagram (frontend → contract → explorer; off-chain text store), data model (struct + enum), **state-transition matrix**, event schema, trust assumptions.
5. **Implementation** — contract functions (signatures + access), role admin, frontend pages (submit/track/staff), deployment (network, address, verification link), gas table.
6. **Testing** — strategy, cases (happy/negative/edge), coverage %, transcript excerpt, known gaps.
7. **Security Analysis** — threat-model table, PII-split rationale, access-control review (SC01), logic/validation review (SC02/SC05), residual risks. Keep to 1–2 pages; cite Alchemy/OWASP checklists.
8. **Results & Discussion** — demo walkthrough (tx hashes), what works, metrics (tests passing, gas, verification), comparison vs prior art (we fixed X that repos A–C missed).
9. **Conclusion & Future Work** — achievements vs objectives, honest limitations, ranked next steps (enterprise mapping: permissioned chain / multisig admin / encrypted evidence vault — one paragraph each).
10. **References** — IEEE-numbered; every URL cited inline. Appendices: contract address + ABI hash, role table, demo script, CO/PO mapping if the SDP requires it.

Formatting/consistency tips the judge explicitly grades: numbered headings/figures/tables with captions, one term per concept (define once in a glossary), code identifiers in `monospace` matching the repo exactly, and consistent tense (past for what was built, present for what the system does).

---

## 6. Bonus-feature ideas: valuable vs gimmicky (<2-day filter)

**Include (each ≤3 h, directly serves transparency/security/demo):**
- (a) **Status timeline from events** (replay `ComplaintStatusChanged`) — the single best bonus; makes "transparent tracking" visible.
- (b) **Staff role admin panel** (`grantRole`/`revokeRole` UI + `RoleGranted` feed) — proves access control live.
- (c) **Hash-verified off-chain text** (show `keccak256(stored text) == on-chain textHash ✓`) — privacy + integrity in one widget.
- (d) **Search/filter dashboard** (by ID, status, reporter) + direct explorer links per complaint.

**Mention as future work only (honest, no stub):** SLA timers/escalation, encrypted IPFS evidence vault, multisig admin + timelock, analytics (aging, repeat-issue heatmap), multilingual UI, upvoting, LLM triage, SMS/2FA, ZK identity, token rewards. Each is real value at production scale but a demo-liability in 2 days (ShikayatBlock's scope is the cautionary tale).

**Recommended shortlist:** ship (a) + (b) + (c) + minimal (d). Four bonuses, all reinforcing the core claim, none requiring new cryptography or infra.

---

## 7. Win plan: 6 moves that most increase top-2 odds

| # | Move | Effort | Why it decides (judge logic) |
|---|---|---|---|
| 1 | **Live verified demo on testnet** — deploy, verify on explorer, rehearse submit→update→timeline→close + one *rejected* unauthorized `updateStatus` (proves access control on stage) | ~3 h (deploy 1 h + verify 0.5 h + script 1.5 h) | "Core flow runs live, not mocked" is the top rubric anchor (https://angelhack.com/blog/hackathon-judging-criteria/); verification link = instant trust (https://info.etherscan.com/how-to-verify-contracts/). |
| 2 | **Passing test suite with negative cases + coverage %** — happy path, unauthorized-update reverts, illegal transitions, empty/bad inputs | ~3–4 h | Only team in the prior-art set with real tests; directly answers "technical soundness" + "handles edge cases". |
| 3 | **Threat-model + PII-split page in report and one slide** — 6-row table, on/off-chain diagram, "private ≠ secret" note | ~1.5 h | Speaks the security architect's language (https://www.alchemy.com/overviews/smart-contract-security-best-practices); turns our hardest constraint into our sharpest edge. |
| 4 | **Event timeline as the hero UI** — every status change explorable with actor/tx/block | ~2–3 h | Nobody in prior art nails it; makes the case-study's core requirement *visible* in 30 seconds. |
| 5 | **Roles done right, demoed** — `STAFF_ROLE` grant/revoke in front of judges; transition matrix slide matching code | ~2 h | Kills the #1 prior-art flaw (single owner) with ~20 lines + kills "copied tutorial" suspicion in Q&A. |
| 6 | **Report consistency pass** — glossary, matching names in code/diagrams/prose, numbered figures, IEEE references, honest limitations + enterprise-mapping paragraph | ~2 h | Brief grades structure/formatting/consistency explicitly; cheapest points per hour on the whole plan. |

Total ≈ 13–15 h spread over 2 days for a small team — feasible, with buffer for debugging. Deliberately excluded: any 5th contract feature, any AI/SMS/ZK integration, any second chain.

---

### Key sources (inline above; consolidated)

- Prior art: Decentralize-Complaint-System, DCMS, BCRS, Blockcomplaint, ethereum-complaint-dapp, OpenComplaintNetwork, ShikayatBlock (GitHub URLs in §1).
- Rubrics: https://angelhack.com/blog/hackathon-judging-criteria/ ; https://www.risein.com/guide/hackathon-judging-rubrics-guide ; https://info.devpost.com/blog/understanding-hackathon-submission-and-judging-criteria ; https://mapdevents.com/hackathon-judging-criteria/ ; https://theinnovationmode.com/hackathon-judging-criteria ; https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table
- Security: https://www.alchemy.com/overviews/smart-contract-security-best-practices ; https://scs.owasp.org/sctop10/ ; https://docs.openzeppelin.com/contracts/4.x/access-control ; https://smartcontractshacking.com/attacks/sensitive-on-chain-data ; https://scsfg.io/hackers/exposed-data ; https://www.fireblocks.com/blog/blockchain-privacy-problem
- Events/data: https://www.eigenlabs.org/blog/principles-and-best-practices-to-design-solidity-events-in-ethereum-and-evm ; https://blog.solidityscan.com/understanding-events-in-smart-contracts-26e8d50b3eef/ ; https://dev.to/solidus_network/the-chain-shouldnt-store-your-data-anchoring-proofs-not-data-1mif ; https://ethereum.stackexchange.com/questions/65488/saving-the-actual-data-vs-hash-of-the-data-which-one-is-better
- Verification/gas: https://info.etherscan.com/how-to-verify-contracts/ ; https://www.quicknode.com/guides/ethereum-development/smart-contracts/different-ways-to-verify-smart-contract-code ; https://www.alchemy.com/overviews/solidity-gas-optimization ; https://rareskills.io/post/gas-optimization
- Report format: https://www.scribbr.com/ieee/ieee-paper-format/ ; https://owl.purdue.edu/owl/research_and_citation/ieee_style/ieee_general_format.html ; https://libguides.reading.ac.uk/reports/structuring ; https://www.filemakr.com/blog/how-to-write-final-year-project-report ; https://www.studocu.com/in/document/lovely-professional-university/enviormental-chemistry/ieee-project-report-format-guidelines/148823854
