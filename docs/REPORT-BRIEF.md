# REPORT BRIEF — BMS Samadhan (for the report writer)

Who this is for: the friend writing the CCA-2 case-study report. Everything
you need — project facts, ideology, tech stack, architecture, evidence,
rubric mapping, screenshot list, IEEE references, formatting checklist — is
in this one file. Figures/screenshots marked **[SHOT]** must be captured fresh
and inserted where noted.

## 0. Submission facts (do not get these wrong)

- Course: BLOCKCHAIN TECHNOLOGY (BAI505A), III Semester AI & ML, CCA-2.
- Case study: College Complaint Management (Case Study 9).
- Suggested title: **"BMS Samadhan — A Blockchain-Based College Complaint
  Management System"** (replace `TITLE OF THE CASE STUDY` on the front sheet).
- Deadline: **07/12/2026, by 4:00 PM.** Front sheet: submitted to
  Dr. Sanjay H. A., Professor, Dept. of AI & ML. Fill in team names + USNs.
- Evaluation: 20 marks scaled to 10. Four criteria — Introduction & Problem
  Understanding (4), Proposed Methodology & System Design (5), Implementation
  & Technical Details (6), Results/Discussion/GitHub (5).
- GitHub (public, verified readable without login):
  **https://github.com/athmabhiram1/blockchain_cca** — put this URL in the
  report; verify it opens in an incognito window before submitting.
- Formatting: A4, Times New Roman, main headings 16pt bold UPPERCASE,
  subheadings 14pt bold, body 12pt, 1.5 spacing, justified, 1-inch margins,
  6pt after paragraphs, page numbers bottom-right, figure captions BELOW
  figures (`Figure 1: …`), table titles ABOVE tables (`Table 1: …`), code in
  Consolas 10pt, IEEE references. Full checklist in §11.

## 1. Project summary (use for Abstract + Introduction)

College complaint registers disappear into notebooks and inboxes: no shared
timeline, no proof of who changed what, no recourse when a resolution is
unfair. BMS Samadhan models a grievance office on a public ledger. Students
file categorized complaints; only a `bytes32` fingerprint of the text (plus
status, category, assignee, timestamps) goes on-chain while the text stays in
the filer's browser; authorized staff advance each case through a fixed
lifecycle; the student can appeal a resolution; every transition is an
on-chain event anyone can audit. Objectives: (1) tamper-evident complaint
lifecycle, (2) role-gated status transitions, (3) public audit trail without
publishing complaint narratives, (4) appeal/reopen recourse, (5) working
Sepolia-ready deployment with a verified contract. Scope: seminar teaching
demo with synthetic data — explicitly NOT an official grievance portal, NOT
anonymous, NOT a legal/SGRC process.

## 2. Ideology — the design philosophy (use for Introduction + Discussion)

The differentiator is behaving like a real grievance office, not adding
crypto gimmicks. Five deliberate positions, each defensible to an evaluator:
1. **Hash-offchain privacy split** — integrity on-chain, narrative off-chain.
2. **Events as the audit log** — no on-chain history array (gas/DoS), timeline
   reconstructed from logs off-chain.
3. **Reasoned resolutions** — resolving requires a written note in the public
   timeline (mirrors reasoned disposal orders in real grievance systems).
4. **Appeal/reopen recourse** — a pending appeal blocks closure; staff reopen
   to UnderReview (mirrors appellate structures; fixes one-sided design).
5. **Radical honesty** — the report and UI claim only *pseudonymous,
   tamper-evident, transparent, role-controlled*; never anonymous,
   confidential, compliant, or official. Evaluators reward this.

Rejected with reasons (shows judgment): upgradeable proxy (key/layout risk),
per-complaint factory (complexity), on-chain history, IPFS/Storacha pinning
(dead hosts + public anyway), ZK anonymity, tokens/DAO, SLA enforcement,
gasless paymaster (second stack for ~0.003 ETH of free testnet gas), dark
mode, analytics. All documented in the repo research notes.

## 3. Tech stack (use for Implementation — present as a table)

| Layer | Choice (pinned) |
|---|---|
| Language / EVM | Solidity 0.8.28, EVM target `cancun`, optimizer 200 runs |
| Access control | OpenZeppelin Contracts 5.6.1 `AccessControl` (`STAFF_ROLE`, `DEFAULT_ADMIN_ROLE`) |
| Dev / test / deploy | Hardhat 3.24.0, `@nomicfoundation/hardhat-toolbox-mocha-ethers` 4.0.0, Ignition |
| Chain library | Ethers.js 6.17.0 (v6 API throughout) |
| Network | Ethereum Sepolia testnet, chain ID 11155111 (local dev: Hardhat node, 31337) |
| Frontend | React 19 + Vite 8 + plain CSS, `ethers` 6.17; social login via Privy (`@privy-io/react-auth` 3.52.2 + `viem` 2.58.10); Vercel-ready SPA |
| Wallets | MetaMask (injected) + email/Google login → Privy embedded EOAs; read-only path works with no wallet |
| Analysis | Slither 0.11.6 (102 detectors); Hardhat coverage |
| Machine | Windows, PowerShell, Node v24.11.0, npm 11.13.0 |

## 4. What is built (use for Implementation + Results)

**Smart contract** (`contracts/ComplaintRegistry.sol`, ~162 lines, NatSpec
throughout, no ETH, no external calls, no proxy):
- `enum Status { Pending, UnderReview, Resolved, Closed }`,
  `enum Category { Academic, Hostel, Facility, FeesAdmin, Other }`.
- Record: `id, reporter, contentHash, category, status, assignee, createdAt,
  updatedAt, appealRequested`. IDs start at 1, sequential.
- 9 functions: `submitComplaint(hash, category)` (any wallet) →
  `updateStatus` (staff; ONLY Pending→UnderReview, UnderReview→Resolved) →
  `closeComplaint` (staff; ONLY Resolved→Closed; blocked by pending appeal) →
  `reopenComplaint` (staff; Resolved/Closed→UnderReview; clears appeal) →
  `setAssignee` (staff-only assignee; `address(0)` unassigns) →
  `addRemark` (staff; non-empty, ≤500 bytes, `keccak256(note)==noteHash`,
  PUBLIC) → `requestAppeal` (reporter only; Resolved/Closed; sets flag, no
  status change) + `getComplaint` (public) + `totalComplaints`.
- Hardening: `onlyExisting(id)` guard on all 7 ID-taking functions;
  last-admin cannot be revoked/renounced; `grantRole` rejects `address(0)`.
- Events (the audit trail): `ComplaintSubmitted, StatusUpdated, RemarkAdded,
  AssigneeSet, AppealRequested`. Custom errors for every revert path.

**Verification evidence (exact — put these numbers in the report):**
- `npx hardhat test` → **47 passing, 0 failing** (46 unit + 250-action
  deterministic invariant suite incl. grant/revoke + submission spam).
- `npx hardhat test --coverage` → **100.00% line / statement**, no gaps.
- Slither → **0 findings**. Fresh localhost deploy byte-matches the artifact.
- `node scripts/smoke-local.mjs` → SMOKE OK (full lifecycle incl. appeal
  block + reopen + close; timeline 1/5/2/1/1 asserted with retries).
- Full write-up: repo `docs/audit-report.md`; threat model:
  repo `docs/security-notes.md`.

**Frontend** (as committed in `40910e6`, being finalized by a second agent):
Home + How-it-works pages, Submit (Describe→Review→Receipt + QR),
wallet-less Track with hero audit timeline + proof box + reporter appeal,
staff dashboard (KPIs, filters, pagination, CSV export, aging badges, case
drawer, required notes, confirm modals), Admin (role grant/revoke, roster,
event feed). Login: Google-first/Email via Privy + MetaMask fallback; no App
ID → MetaMask-only, zero behavior change. **[VERIFY before writing:]**
re-run `npm run build` and capture **[SHOT]s** below — describe only what you
can see working.

## 5. Architecture + workflow (Methodology section)

- **Figure 1: Proposed System Architecture** — draw: Browser UI (4 views) →
  Ethers v6 (provider for reads / signer for writes) → Sepolia: contract
  (storage: current record; logs: 5 events) + off-chain browser store
  (text keyed by chain+contract+id, hash-verified on read). Label what is
  public (address, hash, status, events) vs local (text).
- **Figure 2: Complaint lifecycle (state machine)** — Pending → UnderReview →
  Resolved → Closed, plus Resolved/Closed → UnderReview (reopen), appeal flag
  gating close, `updateStatus(…,Closed)` forbidden.
- **Transaction flow (one paragraph):** connect (MetaMask or email/Google) →
  text hashed `keccak256(toUtf8Bytes)` client-side → `submitComplaint` mined →
  ID parsed from `ComplaintSubmitted` → staff `setAssignee` + `addRemark` +
  `updateStatus` → resolve-with-note → reporter `requestAppeal` → close
  reverts `AppealPending` → `reopenComplaint` → re-resolve → `closeComplaint`;
  timeline = `queryFilter` over the 5 events from the deployment block.
- **Table: Smart contract functions** (9 rows: signature, caller, transition,
  event). **Table: Software requirements** (the §3 stack table).

## 6. Results, discussion, limitations, future work

Results to claim (only with **[SHOT]** evidence): green test run, coverage
table, local lifecycle demo end-to-end, timeline UI, unauthorized-update
revert, appeal-blocks-close. Transaction verification: Etherscan links IF
Sepolia is deployed by deadline — **else use localhost tx hashes from the
smoke run + state clearly that verification shown is on the local Hardhat
chain, with Sepolia deployment as immediate next step.** Never fake an
Etherscan link.
Discussion points: events-vs-storage tradeoff, hash≠confidentiality (short
text brute-forceable), reporter linkage is public (pseudonymous, not
anonymous), free submission ⇒ spam possible, single-admin governance,
`eth_getLogs` head-lag needs timeline retries. Conclusion: working,
tested, auditable prototype meeting all four base functions plus
assignment/notes/appeal. Future work: Sepolia verify + Vercel, paymaster
gasless on mainnet, encrypted evidence vault, multilingual UI, SMS alerts —
one line each, no stubs claimed as done.

## 7. References (IEEE style — copy as-is, renumber to citation order)

[1] Solidity documentation, ver. 0.8.28, Ethereum Foundation. [Online].
Available: https://docs.soliditylang.org/
[2] Nomic Foundation, "Hardhat 3 documentation," 2026. [Online]. Available:
https://hardhat.org/docs/
[3] Ethers.js documentation, ver. 6.17.0. [Online]. Available:
https://docs.ethers.org/
[4] OpenZeppelin, "Access Control," Contracts ver. 5.6. OpenZeppelin Docs.
[Online]. Available: https://docs.openzeppelin.com/contracts/5.x/access-control
[5] Ethereum Foundation, "Networks — Sepolia testnet." [Online]. Available:
https://ethereum.org/developers/docs/networks/
[6] Trail of Bits, "Slither: static analysis framework for smart contracts."
[Online]. Available: https://github.com/crytic/slither
[7] Univ. Grants Commission, "UGC (Redressal of Grievances of Students)
Regulations, 2023." [Online]. Available:
https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf
[8] Government of India, "Digital Personal Data Protection Act, 2023."
[9] Privy Inc., "Embedded wallets documentation." [Online]. Available:
https://docs.privy.io/
[10] MetaMask, "Embedded Wallets documentation." [Online]. Available:
https://docs.metamask.com/embedded-wallets/

## 8. Rubric targeting (what earns full marks)

- Intro/Problem (4): importance + crisp problem statement + 5 objectives +
  scope + explicit non-goals. Use §1 + §2 above verbatim-ish.
- Methodology (5): Figure 1 + Figure 2 + component table + transaction flow +
  contract-design table. This criterion is won with diagrams — make them big
  and readable.
- Implementation (6): stack table with versions, 9-function table, role
  matrix (student/staff/admin × actions), test evidence numbers, deploy steps.
- Results (5): **[SHOT]**s + tx verification + discussion + conclusion +
  future work + GitHub URL. Missing screenshots or a dead GitHub link drops
  this to ≤3 — check both the night before.

## 9. Screenshot checklist (capture fresh, number as Figure 3, 4, 5…)

1. `npx hardhat test` terminal output (47 passing). 2. Coverage table (100%).
3. Submit view + receipt with complaint ID. 4. Track view with timeline.
5. Staff dashboard with KPIs/filters. 6. MetaMask confirmation popup mid-tx.
7. Revert message on unauthorized update. 8. Appeal-pending state blocking
close. 9. Etherscan verified-contract + transaction page (ONLY if Sepolia is
live; else Hardhat node + `getComplaint` output screenshot, honestly labeled).
10. Slither "0 result(s) found" terminal output.

## 10. Placeholders you MUST fill (nothing may say NAME 1 / TITLE OF THE CASE STUDY)

Team names + USNs, case-study title (§0 suggestion), your Sepolia contract
address + tx hashes (if deployed), all **[SHOT]** figures, GitHub URL
re-verified, references renumbered to citation order, page numbers
bottom-right, front sheet exactly as the template.

## 11. Formatting checklist (from the official guidelines — verify each)

A4; Times New Roman everywhere; main headings 16pt bold UPPERCASE;
subheadings 14pt bold; body 12pt; 1.5 line spacing; justified body; 1-inch
margins; 6pt after paragraphs; page numbers bottom-right; figure captions
below, table titles above, numbered consistently; code in Consolas 10pt;
IEEE references; uniform styles throughout; GitHub URL included and live.

## 12. Open risks (check morning of 07/12)

1. Sepolia deployment needs RPC URL + funded key + admin/staff addresses +
Etherscan key — if unavailable, report localhost verification honestly ( §6).
2. Frontend v2 was committed by a second agent and not re-verified here —
confirm `npm run build` + click-through before screenshotting.
3. Stray untracked `styles.css` sits at repo root — delete or ignore; it must
not ship. 4. Confirm repo public in incognito. 5. Freeze code half a day
before the deadline; screenshots after the freeze only.
