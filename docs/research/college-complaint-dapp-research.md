# College Complaint Management on Blockchain — Research (Case 9, BMSIT&M SDP Dec 2026)

> **Scope note (4 Dec 2026):** This file records an exploratory technology/prior-art survey, not the implementation requirements. The current seminar scope is the [design](../superpowers/specs/2026-12-04-college-complaint-dapp-design.md) and [core plan](../superpowers/plans/2026-12-04-college-complaint-dapp-core.md). Treat old rankings, gas estimates, repo descriptions, and feature lists below as unverified leads rather than decisions; the core plan uses primary documentation for the selected stack. The original case handout and rubric are not in the workspace. A public wallet/hash flow is not anonymous; use synthetic demo records only.

Context: BMS Institute of Technology and Management, 3-Day SDP on Blockchain Technology (Smart Contracts, Tokenization, Security, Enterprise Blockchain Development), 3–5 Dec 2026, 5th sem AI&ML. Case 9: students submit complaints, authorized staff update status on-chain (pending / under review / resolved). Suggested fns: submitComplaint(), updateStatus(), getComplaint(), closeComplaint(). Evaluator: Dr. Shashidhar R, Architect Security & Blockchain Software, Samsung R&D Bangalore. Prize top 1–2.

## 1. Verdict: recommended stack (one pick)

**Scoped choice for this project:** Hardhat 3 + Solidity 0.8.x + OpenZeppelin Contracts 5.x `AccessControl` + Ethers.js v6 + React/Vite + MetaMask, with Sepolia as the public application testnet. This is a fit for the existing JS/TS plan, not a universal framework ranking.
- The official Hardhat Ethers/Mocha toolbox provides the Ethers connection library, Mocha TypeScript tests, Ignition deployment and verification support ([Hardhat toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers)). Use `AccessControl` because the requirement includes authorized staff writes; do not add `Pausable` or `ReentrancyGuard` without a concrete behavior and test for them.
- Demo-able + auditable: Hardhat 3 has built-in coverage (`npx hardhat test --coverage`) and an Ethers/Mocha toolbox ([Hardhat testing](https://hardhat.org/docs/guides/testing), [coverage command](https://hardhat.org/docs/reference/edr-simulated-networks), [Ethers toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers)). Sepolia is the public application testnet; check current faucet requirements at rehearsal rather than pinning amounts ([Ethereum networks](https://ethereum.org/developers/docs/networks/)).
- Keep current status in contract storage and query event logs for the off-chain timeline. Solidity view functions cannot read historical events; the frontend must use an RPC log query or explorer service ([Ethereum data availability](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/)).

Alternative frameworks were considered in the early survey but are not selected for this implementation. Do not rely on the survey's compile-speed figures, star counts, or broad “safest” claims; they are not needed to justify the current plan. A private enterprise ledger could be reconsidered only if the assignment or institution requires a permissioned, multi-organization deployment.

## 2. Current demo data boundary

| Data | Where | Why |
|---|---|---|
| Complaint ID, reporter address, content digest, current status, timestamps | On-chain registry | Supports public status reads and role-controlled transitions. Wallet and event linkage are public, so use fictional submissions only. |
| Synthetic complaint text | Same-browser `localStorage`, keyed by chain, contract, and complaint ID | Supports a student/staff walkthrough in one browser without a backend. It does not sync across devices, provide access control, or suit real complaints. |
| Submission and status timeline | `ComplaintSubmitted` and `StatusUpdated` events queried by the frontend | Solidity view functions cannot read historical logs; the contract keeps only current state. The staff event list exposes reporter-to-case links, acceptable only for synthetic demo entries. |

## 3. Earlier contract-shape options (superseded)

> The following paragraph records the discarded feature survey only. The [current design](../superpowers/specs/2026-12-04-college-complaint-dapp-design.md) and [core plan](../superpowers/plans/2026-12-04-college-complaint-dapp-core.md) define the actual interface and lifecycle.

enum Status { Pending, UnderReview, Resolved, Closed } + Reopened path. struct Complaint { id, reporter, contentHash, cid, status, assignee, createdAt, updatedAt }. mapping(uint=>Complaint) + complaintCount. OZ AccessControl: DEFAULT_ADMIN_ROLE (HOD), STAFF_ROLE, students = any address (or STUDENT_ROLE). updateStatus = STAFF_ROLE only with allowed-transition require checks; closeComplaint = reporter-ack OR admin timeout; reopenComplaint by reporter within 14 days. Events: ComplaintSubmitted / StatusUpdated / RemarkAdded / Escalated / Closed / Reopened (indexed id). Extras: ReentrancyGuard, Pausable, no tx.origin, NatSpec + Slither first-pass (https://4irelabs.com/articles/how-to-audit-smart-contracts/).

## 4. Existing repos (ranked prior art)

| # | Repo | Stack | Borrow | Caution |
|---|---|---|---|---|
| 1 | https://github.com/shettysaikumar20/decentralized-complaint-management-system | Solidity + Express/Web3.js + React/Vite + IPFS/Pinata, Ganache | Closest scope: struct + Pending/InProgress/Resolved/Rejected, submitComplaint, updateComplaintStatus(onlyAdmin), confirmResolution/rejectResolution, events, timeline + analytics | No Hardhat tests; simulated_ledger.json fallback — replace with real tests + Sepolia |
| 2 | https://github.com/WAZIR77/BLOCKCHAIN-BASED-COMPLAINT-REGISTRATION-SYSTEM | React+Vite+Tailwind+DaisyUI+Thirdweb, Solidity 0.8.19, Polygon Amoy 80002 live | Best live-demo wiring: CONTRACT_ADDRESS config, ABI js, Register/Search/Update/Admin, Respond(), wrong-network banner | One-complaint-per-wallet overwrite; only Pending/Resolved; single owner-admin — add STAFF_ROLE + UnderReview; no LICENSE, don't copy verbatim |
| 3 | https://github.com/AdityaKumar41/Decentralize-Complaint-System | Hardhat + Ethers.js, MIT | Cleanest starter: submitComplaint, resolveComplaint, getComplaint, deploy.js + Mocha/Chai test | Thin contract, dead Rinkeby refs — retarget Sepolia/Amoy |
| 4 | https://github.com/adarshswaminath/Blockcomplaint | React+Tailwind, Solidity + Foundry | Role/UX: wallet-close, owner admin dashboard (totals, last responded, respond tab) | Wallet-auth only (no OZ); user can flip pending→resolved — invert to staff-only |
| 5 | https://github.com/upperwal/OpenComplaintNetwork | Node + Truffle, demo https://youtu.be/Rw6KoLND9tc | Multi-role inspiration: citizen + station + admin routing, reward extension | Truffle-era unmaintained; oversized criminal-justice framing |
| 6 | https://github.com/ravivats/ethereum-complaint-dapp | Solidity Voting.sol + web3.js | Anonymous + upvote/prioritization differentiator | No roles/lifecycle/tests; commits node_modules |
| 7 generic | https://github.com/OpenZeppelin/openzeppelin-contracts + https://github.com/simibac/ticketing-dapp | OZ AccessControl/Ownable (MIT, 25k+ stars) + Truffle-React-Ganache ticketing | Backbone: hasRole(STAFF_ROLE)/DEFAULT_ADMIN_ROLE; project structure + MetaMask+Ganache runbook | simibac is event-ticket sale, dated — structure only |

Borrow-list: status-machine + two-party close from #1; deployed-demo wiring from #2; Hardhat test/deploy skeleton from #3; OZ hardening; upvote queue from #6 + evidence-CID from #1. Note: ordinary source reuse needs no binary REA; verify licenses (only #3 + OZ confirmed MIT; others unlicensed — credit + rewrite).

## 5. Early feature backlog (not current scope)

> Use the [core plan](../superpowers/plans/2026-12-04-college-complaint-dapp-core.md) for accepted features. The following ideas were explored and then cut.

Core maps 4 suggested fns to state machine Submitted→UnderReview→Resolved→Closed (+Reopened): submitComplaint (student), updateStatus (STAFF_ROLE, remark required for Resolved), getComplaint (public), closeComplaint (reporter-ack or ADMIN timeout), reopenComplaint (reporter, 14d).
Differentiators (cheap, impress security architect): events-for-everything; hash-on-chain/text-off-chain with live hash-match; SLA + escalate() once overdue; anti-spam (one-active-per-category + 3/day); immutable remark history; read views getMyComplaints/getCountsByStatus/getHistory; reopen-not-delete.
CUT and say so in PPT: ERC-20/721 rewards, DAO voting, AI classification, ZK-anonymity, encrypted IPFS, sharding — bloat, unauditable in 3 days; tokenization explicitly out-of-scope (no asset transfer).

## 6. Abuse mitigations

Spam: the earlier concept considered rate limits and per-category caps; they are not in the current seminar scope and do not provide reliable Sybil resistance when any wallet can submit. Staff abuse: role-gated updates and grant/revoke events are demonstrable, but the single-admin demo does not model institutional governance. Front-running is not a primary threat for this no-value workflow. Privacy: use synthetic records only; reporter addresses, timestamps, hashes, and their linkage are public and pseudonymous at best. A transaction signature plus events records an address's on-chain actions, but does not verify student identity or by itself constitute an enterprise audit process.

## 7. Superseded demo proposal

> Use the short flow and network-fallback rules in the [core plan](../superpowers/plans/2026-12-04-college-complaint-dapp-core.md); the script below includes cut features and a stale event schedule.

Accounts: Admin, Staff-1, Student-A/B (pre-funded Sepolia, labeled MetaMask). 0:00 problem + Etherscan verified link; 0:30 Student-A submits → tx + event + hash match; 1:30 Staff→UnderReview, Student-B retry reverts (access control proof); 2:30 Resolve→Reopen→Close with history timeline; 3:30 dashboard counts/overdue, judge reads getComplaint wallet-less; 4:30 security + SDP mapping. Fallbacks: pre-saved tx hashes + screenshots + 60s recording; local Anvil/Hardhat same addresses if WiFi/faucet fails; deploy night before, never live during judging. Show on Etherscan: green-tick verification, Read Contract, tx logs.

## 8. Earlier submission-package sketch (superseded)

> The [core plan](../superpowers/plans/2026-12-04-college-complaint-dapp-core.md) is the current file list, acceptance path, and README/demo scope. This sketch belongs to the superseded expanded feature set.

Repo: /contracts/ComplaintRegistry.sol, /test/*.js (8–10: happy path, unauthorized revert, bad transition, reopen, rate limit), /scripts/deploy.js, /frontend/ (submit/track/admin), deployed-addresses.json (Sepolia + hashes), README. README: problem, roles + state diagrams, run steps, test screenshot, addresses, security decisions, limits. PPT 8 slides: Problem, State machine, Smart contracts (AccessControl+events), Security (abuse table), Enterprise patterns (roles/SLA/audit/hash-offchain), Tokenization out-of-scope rationale, Live demo + Etherscan, Future (IPFS pinning, multi-dept roles).
