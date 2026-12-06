# BMS Samadhan — College Complaint Management Dapp Implementation Plan

> **Superseded:** This was the expanded draft reviewed on 4 December 2026. Use [the revised core plan](2026-12-04-college-complaint-dapp-core.md) and [its design](../specs/2026-12-04-college-complaint-dapp-design.md) as the current scope. This file is retained so the earlier research and feature ideas are not lost; do not execute its task list.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship BMS Samadhan, a demo-winning on-chain college complaint portal (students file, staff update, public audit) on Sepolia within the 3-day SDP.

**Architecture:** Minimal Solidity registry — only ids, hashes, statuses, and counters live on-chain; full text stays off-chain; history is on-chain structs plus indexed events for the audit trail. OpenZeppelin AccessControl gates every write. Vite + React + Ethers.js v6 frontend with three routed views. Hardhat 3 is the source of truth; a pinned flattened copy is the Remix emergency redeploy.

**Tech Stack:** Hardhat 3 + Ignition, Solidity 0.8.28 (optimizer 200 runs), OpenZeppelin Contracts 5.x, Ethers.js v6 (only — never v5 patterns), React + Vite + MetaMask/RainbowKit, Sepolia (chain id 11155111) + Etherscan verify (v2 API key), Pinata/IPFS optional for evidence. Config via dotenv `.env` (gitignored) + `.env.example`. Do NOT mix in Hardhat 2 `vars` patterns or `hardhat-waffle`.

**Spec:** `docs/research/college-complaint-dapp-research.md` (stack verdict A, borrow-list, cuts) + BMS Samadhan UI spec (Submit / Track / Admin, maroon/navy/paper/gold tokens). Prior art surveyed, not copied: shetty DCMS, WAZIR Amoy demo, Aditya Hardhat starter; backbone: OZ, Hardhat, Scaffold-ETH-2 wallet patterns.

## Global Constraints

- Solidity `0.8.28` pinned in `hardhat.config.js`, Remix compiler, and flattened copy; optimizer enabled, 200 runs; EVM version default (record it at deploy for verification).
- Secrets only in `.env` (never committed): `SEPOLIA_RPC_URL`, `PRIVATE_KEY`, `ETHERSCAN_API_KEY`. `.env.example` committed with empty keys. No mainnet keys on seminar WiFi.
- No PII on-chain — `contentHash`/`cid`/category/timestamps only.
- Writes gated by `AccessControl` (`STAFF_ROLE`, `DEFAULT_ADMIN_ROLE`); no `onlyOwner`, no `tx.origin`.
- Every state change emits its event with indexed `complaintId`.
- Deploy night before judging; never live-deploy from scratch on stage.

## Review Focus

- Non-staff `updateStatus` expecting success → must revert `AccessControlUnauthorizedAccount`. Pinned by Task 1 test `update_by_nonstaff_reverts`.
- Skipped transition (Pending→Resolved) → must revert `InvalidTransition`. Pinned by Task 1 test `skip_to_resolved_reverts`.
- Spam burst (4th submit same day, or 2nd active same category) → must revert, counts unchanged. Pinned by Task 1 tests `rate_limit_blocks_4th` and `one_active_per_category`.
- Empty `contentHash` (`bytes32(0)`) or empty `cid` submit → must revert `EmptyContent`. Pinned by Task 1 test `empty_submit_reverts`.
- Wallet-less Etherscan Read of `getComplaint`/`getHistory`/`getCounts` → must return data. Pinned by Task 1 test `public_views_readable` (calls with no signer) and Task 3 manual check opening Etherscan Read Contract with no wallet.

---

## File Structure

```
casestudy_cca/
  contracts/ComplaintRegistry.sol        # The one contract: roles, state machine, events, errors. No Token code.
  contracts/ComplaintRegistry_flat.sol   # Flattened, pragma pinned 0.8.28 — Remix fallback only, generated, never edited by hand.
  test/ComplaintRegistry.test.js         # 14 tests (list in Task 1). Only test file.
  ignition/modules/Complaint.js          # Ignition module deploying ComplaintRegistry with constructor arg initialAdmin.
  hardhat.config.js                      # Hardhat 3 + toolbox, networks hardhat/localhost/sepolia, Etherscan v2 key from .env.
  .env / .env.example                    # Secrets (gitignored) / empty template (committed).
  scripts/fund-check.js                  # Read-only: prints balances of the 4 judging accounts. No key writes.
  frontend/
    src/App.jsx                          # Router: /submit, /track, /track/:id, /admin + header/footer chrome.
    src/lib/contract.js                  # getContract, submitComplaintTx, fetchComplaint, fetchHistory, fetchCounts.
    src/components/TxLink.jsx           # Mono hash + copy + Etherscan link. Every hash on screen uses this.
    src/components/StatTiles.jsx         # 4 count cards with Etherscan links.
    src/pages/Submit.jsx                 # File-a-complaint card (3-step: Describe → Confirm → Receipt).
    src/pages/Track.jsx                  # ID search + timeline + audit table.
    src/pages/Admin.jsx                   # Staff table + Respond dialog + lock card for non-staff.
    .env / .env.example                  # VITE_CONTRACT_ADDRESS, VITE_CHAIN_ID=11155111.
  deployed-addresses.json                # { sepolia: { contract, deployTx, blockNumber, verified: true }, accounts: { admin, staff, studentA, studentB } }
  README.md                              # Problem, diagrams, run steps, test output, addresses, security decisions, limits.
  ppt/outline.md                         # 8 slides with per-slide bullets (Task 4).
```

## Contract Spec (exact — implement verbatim)

- Roles: `bytes32 STAFF_ROLE = keccak256("STAFF_ROLE")`; `DEFAULT_ADMIN_ROLE` (0x00) is admin of all roles. Constructor `constructor(address initialAdmin)` grants both roles to `initialAdmin` via `_grantRole` (never `grantRole` in constructor).
- `enum Status { Pending, UnderReview, Resolved, Closed }` (order fixed — tests assert numeric values 0..3).
- `struct Complaint { uint256 id; address reporter; bytes32 contentHash; string cid; uint8 category; Status status; address assignee; uint64 createdAt; uint64 updatedAt; uint64 slaDeadline; }` Category codes fixed: 0 Hostel, 1 Mess, 2 Academics, 3 Facilities, 4 Transport, 5 Other. `category > 5` reverts `BadCategory`.
- `struct HistoryEntry { Status fromStatus; Status toStatus; address actor; bytes32 remarkHash; uint64 at; }`
- Storage: `complaints(id)`, `history(id)` array, `activeByReporterCategory(reporter, category) -> id` (0 = none), `submitsToday(reporter)` + `submitDay(reporter)` (day = `block.timestamp / 1 days`), counters `totalCount, pendingCount, underReviewCount, resolvedCount, closedCount`, `escalated(id)` bool.
- Limits (fixed values): max 3 submits per reporter per UTC day; one active (non-Closed) complaint per reporter per category; SLA = 7 days (`slaDeadline = createdAt + 7 days`); reopen window = 14 days after resolution.
- Functions (exact signatures):
  - `submitComplaint(bytes32 contentHash, string calldata cid, uint8 category) external whenNotPaused returns (uint256 id)`
  - `updateStatus(uint256 id, Status newStatus, bytes32 remarkHash) external onlyRole(STAFF_ROLE)`
  - `getComplaint(uint256 id) external view returns (Complaint memory)`
  - `getHistory(uint256 id) external view returns (HistoryEntry[] memory)`
  - `getCounts() external view returns (uint256 total, uint256 pending, uint256 underReview, uint256 resolved, uint256 closed)`
  - `reporterIds(address reporter) external view returns (uint256[] memory)` + `reporterCount(address) external view returns (uint256)`
  - `closeComplaint(uint256 id) external` (reporter ack when Resolved, or `DEFAULT_ADMIN_ROLE` any time after Resolved)
  - `reopenComplaint(uint256 id, bytes32 reasonHash) external` (reporter only, from Resolved, within 14 days → UnderReview)
  - `escalate(uint256 id) external` (anyone, only when overdue and status Pending/UnderReview, one-shot)
  - `pause() / unpause() external onlyRole(DEFAULT_ADMIN_ROLE)`
- Transition matrix (all else reverts `InvalidTransition`): Pending→UnderReview (staff); UnderReview→Resolved (staff, `remarkHash != 0` else `RemarkRequired`); Resolved→Closed (reporter or admin); Resolved→UnderReview (reporter reopen ≤14d else `TooLate`); Closed terminal. Counters move on every transition; `activeByReporterCategory` clears on Close.
- Events (exact, all indexed `id`):
  - `event ComplaintSubmitted(uint256 indexed id, address indexed reporter, uint8 category);`
  - `event StatusUpdated(uint256 indexed id, Status fromStatus, Status toStatus, address indexed actor);`
  - `event RemarkAdded(uint256 indexed id, address indexed actor, bytes32 remarkHash);` (emitted inside every `updateStatus`/`reopen` that carries a remark)
  - `event Escalated(uint256 indexed id, address indexed actor);`
  - `event Closed(uint256 indexed id, address indexed actor);`
  - `event Reopened(uint256 indexed id, address indexed actor);`
- Errors (exact names): `EmptyContent()`, `BadCategory(uint8)`, `RateLimited()`, `ActiveExists()`, `InvalidTransition(Status, Status)`, `RemarkRequired()`, `NotReporter()`, `TooLate()`, `NotOverdue()`, `AlreadyEscalated()`. Access control uses OZ `AccessControlUnauthorizedAccount`.

---

### Task 1: Contract + tests

**Files:**
- Create: `contracts/ComplaintRegistry.sol`
- Create: `test/ComplaintRegistry.test.js`
- Test: `test/ComplaintRegistry.test.js`

**Interfaces:**
- Consumes: OZ 5.x `AccessControl`, `Pausable`, `ReentrancyGuard` (guard on `submitComplaint`/`updateStatus` as defense-in-depth).
- Produces: the 9 functions + 6 events + 10 errors named in Contract Spec, with the exact signatures above. Later tasks use `getContract` ABI only — no task may change a signature without updating this spec first.

- [ ] **Step 1: Write the 14 failing tests** in `test/ComplaintRegistry.test.js` (Mocha/Chai + toolbox matchers, `loadFixture` deploying with `initialAdmin = admin`):
  1. `submit_assigns_id_1_and_pending` — submit(hostel) → id 1, status 0, `ComplaintSubmitted` emitted, counts (1,1,0,0,0).
  2. `empty_submit_reverts` — `contentHash = bytes32(0)` → `EmptyContent`.
  3. `bad_category_reverts` — category 6 → `BadCategory`.
  4. `rate_limit_blocks_4th_same_day` — 3 submits ok, 4th → `RateLimited`.
  5. `one_active_per_category` — 2nd active Hostel → `ActiveExists`; Mess ok.
  6. `staff_moves_pending_to_underreview` — emits `StatusUpdated(0,1)`; counts update.
  7. `update_by_nonstaff_reverts` — student call → `AccessControlUnauthorizedAccount`.
  8. `skip_to_resolved_reverts` — Pending→Resolved → `InvalidTransition`.
  9. `resolve_requires_remark` — remark 0 → `RemarkRequired`; with remark → ok.
  10. `close_by_reporter_after_resolved` — full flow → Closed, emits `Closed`, counts update, category slot freed.
  11. `reopen_within_14d` — reporter reopens at +13d → UnderReview + `Reopened`.
  12. `reopen_after_14d_reverts` — time-travel +15d → `TooLate`.
  13. `escalate_only_when_overdue_oneshot` — early → `NotOverdue`; +8d → ok + `Escalated`; repeat → `AlreadyEscalated`.
  14. `public_views_readable` — `getComplaint`/`getHistory`/`getCounts` via provider with no signer.
- [ ] **Step 2: Run tests, verify all fail**

Run: `npx hardhat test`
Expected: FAIL — `HH700: Artifact for contract "ComplaintRegistry" not found`.

- [ ] **Step 3: Implement `contracts/ComplaintRegistry.sol`** per Contract Spec verbatim (NatSpec on every external function, `whenNotPaused` on submits/updates, reads always open).
- [ ] **Step 4: Run tests + coverage, verify pass**

Run: `npx hardhat test`
Expected: 14 passing.
Run: `npx hardhat coverage`
Expected: lines >85%; save screenshot to `ppt/coverage.png`.

- [ ] **Step 5: Commit**

```bash
git add contracts/ComplaintRegistry.sol test/ComplaintRegistry.test.js
git commit -m "feat: complaint registry + 14 tests"
```

### Task 2: Deploy + verify (Hardhat primary, Remix fallback)

**Files:**
- Create: `ignition/modules/Complaint.js`
- Create: `hardhat.config.js`, `.env.example`
- Create: `deployed-addresses.json`
- Create: `contracts/ComplaintRegistry_flat.sol` (generated via flatten, pragma pinned — never hand-edited)
- Create: `scripts/fund-check.js`

**Interfaces:**
- Consumes: Task 1 contract artifact + ABI.
- Produces: `deployed-addresses.json` shaped `{ sepolia: { contract: "0x…", deployTx: "0x…", blockNumber: N, verified: true }, accounts: { admin, staff, studentA, studentB } }`. Task 3 reads `sepolia.contract` from this file — no hardcoded addresses in frontend source.

- [ ] **Step 1: Configure Sepolia (dotenv, Hardhat 3)**

`hardhat.config.js` networks: `hardhat {chainId 31337}`, `localhost {chainId 31337, url 127.0.0.1:8545}`, `sepolia {chainId 11155111, url process.env.SEPOLIA_RPC_URL, accounts [process.env.PRIVATE_KEY]}`; Etherscan v2 key from `process.env.ETHERSCAN_API_KEY`. `.env.example` lists the three keys empty. Never `0x`-prefix a key twice (guard: strip leading `0x` if present).

- [ ] **Step 2: Fund the 4 judging accounts 1–2 days early**

Order: Chainlink faucet 0.5 (no mainnet gate) → Alchemy 0.1/24h → QuickNode ~0.05/12h → PoW miner as last resort. One address per faucet per window, in parallel.

Run: `node scripts/fund-check.js`
Expected: all four balances ≥ 0.05 SepoliaETH.

- [ ] **Step 3: Deploy to Sepolia**

Run: `npx hardhat ignition deploy ignition/modules/Complaint.js --network sepolia`
Expected: module `Complaint` deployed, address printed, recorded under `ignition/deployments/chain-11155111`; copy address + tx + block into `deployed-addresses.json`.

- [ ] **Step 4: Verify on Etherscan**

Run: `npx hardhat verify --network sepolia <address> <initialAdmin>`
Expected: `Successfully verified contract` → Etherscan shows green tick; open Read Contract and call `getCounts` with no wallet.

- [ ] **Step 5: Generate the Remix fallback**

Run: flatten to `contracts/ComplaintRegistry_flat.sol`, set pragma to exact `0.8.28`, compile once in Remix, confirm green check.
Expected: fallback file compiles clean; deploy path (Injected Provider → Sepolia) documented in README. Never used unless Hardhat deploy path is unavailable.

- [ ] **Step 6: Commit**

```bash
git add ignition hardhat.config.js .env.example deployed-addresses.json scripts/fund-check.js contracts/ComplaintRegistry_flat.sol
git commit -m "chore: sepolia deploy + verify"
```

### Task 3: Frontend (BMS Samadhan)

**Files:**
- Create: `frontend/src/App.jsx` (routes `/submit`, `/track`, `/track/:id`, `/admin` + header/footer chrome)
- Create: `frontend/src/lib/contract.js` (no other file touches ethers directly)
- Create: `frontend/src/components/TxLink.jsx`, `StatTiles.jsx`
- Create: `frontend/src/pages/Submit.jsx`, `Track.jsx`, `Admin.jsx`
- Create: `frontend/.env.example` (`VITE_CONTRACT_ADDRESS=`, `VITE_CHAIN_ID=11155111`)

**Interfaces:**
- Consumes: Task 2 `deployed-addresses.json` address + contract ABI. `lib/contract.js` exposes: `getReadContract()` (provider), `getWriteContract()` (signer via `BrowserProvider`), `submitComplaintTx(contentHash, cid, category)`, `fetchComplaint(id)`, `fetchHistory(id)` (via `queryFilter`), `fetchCounts()`, `hashText(text)` (keccak256 of canonical text). Pages call only these — never raw ethers.
- Produces: working Submit/Track/Admin against Sepolia; `TxLink` used for every hash on screen.

- [ ] **Step 1: Scaffold + component install**

Run: `npm create vite@latest frontend -- --template react`, then `npx shadcn@latest init` and `npx shadcn@latest add button card table dialog badge form input textarea select sonner tabs skeleton tooltip pagination`.
Expected: `components/ui/` populated; `npm run dev` renders blank chrome with BMS header (maroon crest, tab nav, network badge, wallet button) and footer (contract address + Etherscan link + "hashes only" note).

- [ ] **Step 2: Wallet + read layer**

Implement `lib/contract.js` with Ethers v6 only (`BrowserProvider`, async `getSigner`); Sepolia guard badge (green `11155111` / red wrong-network blocking writes); read-only banner when disconnected. Borrow the connect-button pattern from Scaffold-ETH-2, ported to Vite.
Expected: connecting MetaMask shows `0x…` avatar menu; wrong network shows red banner and disables Submit.

- [ ] **Step 3: Submit view**

`Submit.jsx`: category select (6 fixed codes), title input, description textarea (min 20 chars, "no name/phone" helper), optional evidence (hash shown, "pinned off-chain" caption), live `contentHash` preview, 3-step indicator, receipt state (big ID + tx + block + Track CTA + QR deep-link). Revert strings translated to plain language.
Expected: filing as Student-A mines, receipt shows, Etherscan link opens the tx.

- [ ] **Step 4: Track + Admin views**

`Track.jsx`: ID search + My-complaints toggle; meta card; 4-node timeline (Pending slate → UnderReview amber → Resolved green → Closed navy) with tx links; audit table of `StatusUpdated` rows. `Admin.jsx`: staff table (ID/Category/Title/Reporter/SLA chip/Status/Actions) with pagination; Respond dialog offering only legal next-states (others disabled with rule tooltip); remark required for Resolve; non-staff sees lock card + "try forbidden update" revert-demo button; `sonner` toasts for submitted/confirmed/failed.
Expected: full flow Student-A → Staff → Resolve → Reopen → Close renders correctly; Student-B retry of `updateStatus` shows the revert toast.

- [ ] **Step 5: Full pass on 4 accounts + commit**

Run: `npm run dev`; exercise Admin/Staff/Student-A/Student-B end to end on Sepolia.
Expected: no console errors; every hash clickable to Etherscan.

```bash
git add frontend
git commit -m "feat: bms samadhan frontend"
```

### Task 4: Demo + submission package

**Files:**
- Create: `README.md`
- Create: `ppt/outline.md`, `ppt/coverage.png` (from Task 1)
- Modify: `deployed-addresses.json` (final tx hashes appended)

**Interfaces:**
- Consumes: Task 1 coverage output, Task 2 verified address, Task 3 working app + 60s recording.
- Produces: the judging package. Nothing in this task changes code.

- [ ] **Step 1: README** — problem + BMS context; roles diagram (admin/staff/student × allowed calls); state diagram (4 states + reopen); run steps (install, test, deploy, frontend); test output pasted; contract address + Etherscan link; security decisions (roles, remark rule, rate limits, hash-only, no PII); known limits (paginated reads, single chain, off-chain SLA clock).
- [ ] **Step 2: PPT — 8 slides, one theme each:** 1 Problem (campus complaints, no tamper-proof trail). 2 State machine (diagram + who-moves-what). 3 Smart contracts (AccessControl roles + 6 events + custom errors). 4 Security (threat table: spam/staff-abuse/privacy/front-run/repudiation + mitigation each). 5 Enterprise patterns (roles, SLA+escalation, audit trail, hash-offchain). 6 Tokenization: explicitly out-of-scope (grievances non-transferable; a token adds false ownership). 7 Live demo + Etherscan (verified link + QR). 8 Future (IPFS pinning, multi-department roles, private-chain port).
- [ ] **Step 3: 5-minute demo script + fallbacks** — 0:00 problem + verified link open; 0:30 Student-A submits (tx + event); 1:30 Staff→UnderReview, Student-B retry reverts (access-control proof); 2:30 Resolve→Reopen→Close with timeline; 3:30 dashboard counts + judge reads `getComplaint` wallet-less on Etherscan; 4:30 security + SDP mapping close. Fallbacks: 2–3 pre-saved tx hashes + screenshots + labeled 60s RECORDING; `npx hardhat node` localhost ready; deploy night before, frozen code 2–4h prior.
- [ ] **Step 4: Commit**

```bash
git add README.md ppt deployed-addresses.json
git commit -m "docs: submission package"
```
