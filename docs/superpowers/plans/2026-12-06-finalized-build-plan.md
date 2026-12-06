# BMS Samadhan — Finalized Design & Build Plan (v4)

> Status: **APPROVED by user ("build the full plan"); backend/contract BUILT and VERIFIED** (45 tests passing, 100% coverage, Slither 0 findings, smoke OK). Frontend deferred by user. This §3 spec was revised post-approval with the applied delta (appeal/reopen from Closed, staff-only assignee, hashed remarks, last-admin guards, `onlyExisting`); it now describes the as-built contract. Supersedes v3 and all earlier plans.

**Goal:** A working, verified Sepolia dapp where a student files a categorized complaint, staff triage/assign/resolve it with a reasoned note, the student can appeal a resolution, and anyone can read the current state plus the full on-chain audit timeline. Built to win Case Study 9 on technical soundness, security reasoning, and a live demo.

**Architecture:** one `ComplaintRegistry` contract (OZ `AccessControl`, event-sourced audit trail) + **Vite React SPA** on Vercel + Sepolia. Complaint text stays in the browser; only a `bytes32` integrity hash, category, status, assignee, and timestamps go on-chain.

---

## 1. Decisions on the user's doubts

### Vite vs Next.js → **Vite**
The app is 100% client-side (ethers v6 `BrowserProvider(window.ethereum)` + public RPC reads). Next.js SSR/ISR/server features add nothing; App Router would force `'use client'` + `useEffect`/`typeof window` guards on every wallet component, plus hydration-mismatch risk and ~0.5–1 day of migration churn (env renames, static-export constraints). Next.js static export is "Vite with extra steps and extra prohibitions." **Stay on Vite.**

**Vercel settings (Vite):**
- Framework preset: `Vite` (auto-detected)
- Build: `npm run build` · Output: `dist` · Install: `npm install`
- Node: `24.x` via `engines.node`
- `vercel.json` only for SPA rewrite: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` (`?id=` query params need no rewrite)
- Env (Production + Preview): `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID=11155111`, `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL`
- No serverless functions; Hobby tier is plenty.

### Remix → **keep as the contract-deploy fallback**
Independent of the frontend. Same Solidity source, 0.8.28 / optimizer 200 / cancun, Injected Provider on Sepolia, paste the resulting address into `VITE_CONTRACT_ADDRESS`. Runbook: `docs/runbooks/remix-fallback.md`.

### Windows → **optimize the whole toolchain**
- Check `$PSVersionTable`; Windows PowerShell 5.1 has no `&&` — use separate commands or `;` / `if ($?)`.
- `.gitattributes`: `* text=auto eol=lf` (avoid CRLF churn).
- Exact-case imports and file names (Windows is case-insensitive; Vercel/Linux is not — this is a real deploy failure).
- `engines.node: "24.x"`, commit lockfile, use `npm ci`.
- Forward-slash paths in configs; no `NODE_OPTIONS` hacks; avoid deep OneDrive paths.
- Two terminals: `npx hardhat node` and `npm run dev`.
- No inline env in npm scripts (no `cross-env` needed).

### Storage → **no Storacha**
Verified: `storacha.network` redirects to a paid S3 product (`fil.one`), its console/upload hosts are DNS-dead, and `@storacha/client` is stale. IPFS is public anyway. Decision: hash on-chain + text in `localStorage` (and IndexedDB only for an optional evidence file). Honest: integrity, not confidentiality.

---

## 2. What makes this 10× better (domain research)

The differentiator is not more crypto. It is that this behaves like a real grievance office:

1. **Assignment / department queue** — a complaint is owned by someone; staff can take/assign. Turns a form into an office.
2. **Reasoned resolution notes** — resolving requires a written reason; it appears in the public timeline. Turns a button-click into a decision (mirrors CPGRAMS reasoned disposal / UGC reasoned order).
3. **Appeal / reopen** — a student can contest a resolution; staff reopen to `UnderReview`. Fixes the product's moral geometry (UGC Ombudsperson / CPGRAMS appellate / OIA external review all require recourse).

Supporting: hero audit timeline, search/filter, stats + aging, case-ID/QR/receipt, role-admin panel.

**Do not build:** on-chain SLA enforcement, email/SMS/push, ZK anonymity, upvoting/leaderboards, duplicate-merge workflow, IPFS pinning, multisig logic, dark mode, on-chain history array/factory/proxy, on-chain PII, tokenization.

---

## 3. Final contract spec

`contracts/ComplaintRegistry.sol` — Solidity `0.8.28`, OZ `AccessControl`, no proxy, no ETH handling.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract ComplaintRegistry is AccessControl {
    enum Status { Pending, UnderReview, Resolved, Closed }
    enum Category { Academic, Hostel, Facility, FeesAdmin, Other }

    struct Complaint {
        uint256 id;
        address reporter;
        bytes32 contentHash;
        Category category;
        Status status;
        address assignee;
        uint64 createdAt;
        uint64 updatedAt;
        bool appealRequested;
    }

    uint256 public constant MAX_NOTE_LENGTH = 500;
    bytes32 public constant STAFF_ROLE = keccak256("STAFF_ROLE");

    uint256 private _nextId = 1;
    uint256 private _adminCount;
    mapping(uint256 => Complaint) private _complaints;

    error ZeroAddress();
    error EmptyContentHash();
    error UnknownComplaint(uint256 id);
    error InvalidTransition(Status from, Status to);
    error NotReporter();
    error NoteTooLong();
    error NoteHashMismatch();
    error AppealPending(uint256 id);
    error EmptyNote();
    error NotStaff(address account);
    error CannotRevokeLastAdmin();
    error CannotRenounceLastAdmin();

    event ComplaintSubmitted(uint256 indexed id, address indexed reporter, Category indexed category, bytes32 contentHash, uint64 createdAt);
    event StatusUpdated(uint256 indexed id, Status oldStatus, Status newStatus, address indexed actor, uint64 updatedAt);
    event RemarkAdded(uint256 indexed id, address indexed author, bytes32 noteHash, string note);
    event AssigneeSet(uint256 indexed id, address indexed assignee, address indexed actor);
    event AppealRequested(uint256 indexed id, address indexed reporter, uint64 requestedAt);

    /// @dev Reverts unless `id` names a filed complaint: `id == 0 || id >= _nextId`.
    modifier onlyExisting(uint256 id) { ... }

    constructor(address initialAdmin, address initialStaff) {
        if (initialAdmin == address(0) || initialStaff == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(STAFF_ROLE, initialStaff);
        _adminCount = 1;
    }

    // grantRole: rejects address(0); tracks _adminCount for DEFAULT_ADMIN_ROLE.
    // revokeRole / renounceRole: revert if they would remove the last admin.

    function submitComplaint(bytes32 contentHash, Category category) external returns (uint256 id) {
        if (contentHash == bytes32(0)) revert EmptyContentHash();
        id = _nextId++;
        uint64 ts = uint64(block.timestamp);
        _complaints[id] = Complaint(id, msg.sender, contentHash, category, Status.Pending, address(0), ts, ts, false);
        emit ComplaintSubmitted(id, msg.sender, category, contentHash, ts);
    }

    function updateStatus(uint256 id, Status newStatus) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        // legal: Pending→UnderReview, UnderReview→Resolved; Closed is never accepted here
        ...
    }

    function closeComplaint(uint256 id) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        // requires Resolved; reverts AppealPending(id) while an appeal is open
        ...
    }

    function reopenComplaint(uint256 id) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        // Resolved→UnderReview or Closed→UnderReview; clears appealRequested
        ...
    }

    function setAssignee(uint256 id, address assignee) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        // address(0) unassigns; any other assignee must hold STAFF_ROLE (else NotStaff)
        ...
    }

    function addRemark(uint256 id, bytes32 noteHash, string calldata note) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        // rejects empty notes; caps at 500 bytes; requires keccak256(bytes(note)) == noteHash;
        // advances updatedAt. Notes are public log data, not confidential.
        ...
    }

    function requestAppeal(uint256 id) external onlyExisting(id) {
        // reporter only; Resolved or Closed; reverts if one is already pending; sets appealRequested
        ...
    }

    function getComplaint(uint256 id) external view onlyExisting(id) returns (Complaint memory) { ... }
    function totalComplaints() external view returns (uint256) { return _nextId - 1; }
}
```

**State machine (tested, 45 tests + 250-action invariant run):**
- `Pending → UnderReview → Resolved → Closed`
- `Resolved → UnderReview` and `Closed → UnderReview` (reopen by staff only; clears appeal)
- `updateStatus(id, Closed)` reverts; only `closeComplaint` closes.
- `closeComplaint` reverts `AppealPending` while an appeal is open.
- `requestAppeal` only by the original reporter, while `Resolved` or `Closed`; emits an event, does **not** change status (staff reopen is the authority boundary); duplicate appeals revert.
- `setAssignee` accepts `address(0)` to unassign; non-zero assignees must hold `STAFF_ROLE`.
- `addRemark` is public log data, integrity-anchored by `noteHash`, not confidential; empty and >500-byte notes revert.
- `getComplaint` works with no signer; IDs start at 1 and are consecutive.
- Category is routing metadata, not a finding or legal classification.
- Role safety: the last admin cannot be revoked or renounce; `grantRole` rejects `address(0)`.

**Hash note:** `contentHash = keccak256(toUtf8Bytes(text))` proves integrity, not confidentiality; short text is brute-forceable. Production would salt; documented in README/report.

---

## 4. Frontend spec

**Stack:** React 19 + Vite 8 + `ethers` 6.17 + plain CSS. Deployed to Vercel as a static SPA. Env: `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`, `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL`.

**Screens (4):**
1. **Submit** — 3 steps: Describe (category + text, fictional-data banner, live hash) → Review (what is public, what stays local) → Receipt (ID, tx, QR, print, copy). Saves text in `localStorage` keyed `bms-samadhan:{chainId}:{address}:{id}`.
2. **Track** — works without a wallet. ID search + `?id=7` deep link. Shows current state, assignee, verified local text, and the merged audit timeline (`ComplaintSubmitted`, `StatusUpdated`, `RemarkAdded`, `AssigneeSet`, `AppealRequested`) with actor, time, block, tx, Etherscan link. Appeal button when `Resolved` and connected account is the reporter.
3. **Staff** — gated writes. KPI strip (open, under review, resolved, aging >48h). Filter by status/category/assignee; 20/page. Detail panel with legal next actions only, required resolution note, assign/take, reopen. Confirm modal before every write.
4. **Admin** — contract card (address, chain, deploy block, verified link), role roster, grant/revoke `STAFF_ROLE`, live `RoleGranted`/`RoleRevoked` feed, RPC health.

**Robustness:** guard `window.ethereum`; read-only `JsonRpcProvider` fallback so Track always works; `(await provider.getNetwork()).chainId` is a **bigint**; wrong-chain banner + switch/add Sepolia (`0xaa36a7`); `accountsChanged` refresh, `chainChanged` reload, listener cleanup; `queryFilter` from `deploymentBlock` in ≤2,000-block chunks, halve on error, fall back to `getComplaint`; localStorage failure must not hide a confirmed tx; busy flag prevents double-submit; explicit pending/confirmed/rejected/reverted states.

**UI:** BMS maroon/navy/paper/gold; gold never for body text (2.42:1 fails); status chips never colour-alone; focus rings; `role=status/alert`; reduced motion; breakpoints 1120/640; skeletons, empty states, toasts; print stylesheet for receipts.

---

## 5. Honest claims (drives UI + report)

Allowed: **pseudonymous**, **tamper-evident**, **transparent status tracking**, **role-controlled**, **selectively auditable**.
Not allowed: anonymous, confidential, GDPR/DPDP-compliant, official BMSIT&M portal, "closed = resolved", "hash makes it private".

Banner: *"Demo only. Use fictional complaints. Records are public and pseudonymous; do not enter real names, IDs, or accusations. This is not an official institutional grievance portal."*

`Closed` = staff marked a resolved case administratively complete — not student acceptance, not an SGRC decision, not the end of any appeal.

---

## 6. Build lanes (only after approval)

### Lane A — Contract + tests (blocking)
Files: `contracts/ComplaintRegistry.sol`, `test/ComplaintRegistry.test.ts`, `hardhat.config.ts`, `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `scripts/export-abi.mjs`.
- Scaffold Hardhat 3 with **"TypeScript Hardhat project using Mocha and Ethers.js"** (not viem); `"type": "module"`.
- Pin `hardhat@3.24.0`, `@nomicfoundation/hardhat-toolbox-mocha-ethers@4.0.0`, `ethers@6.17.0`, `@openzeppelin/contracts@5.6.1`.
- Config: `defineConfig`, `plugins`, `solidity 0.8.28` + optimizer 200 + `evmVersion: "cancun"`, `localhost` + `sepolia` `type:"http"`, `configVariable`.
- Tests first: constructor zeros, role grant/revoke, unauthorized update/close/reopen/assign/remark, ID sequence, empty hash, unknown ID, public read, all legal transitions + events, all illegal transitions, close-before-resolve, reopen only from Resolved, appeal only by reporter while Resolved, `updateStatus(...,Closed)` reverts, `totalComplaints`.
- `npx hardhat test`, `npx hardhat test --coverage`, export ABI.

### Lane B — Frontend
Files: `frontend/**` (overwrite the cancelled scaffold).
- Vite React + ethers; `contract.js` (provider, read/write, all calls, `hasRole`, chunked event queries); `demoStorage.js`.
- 4 screens + plain CSS per §4.
- `npm run build` passes; localhost smoke test: submit → track → unauthorized update reverts → assign → note → resolve → appeal → reopen → resolve → close → timeline.

### Lane C — Deploy + verify + Vercel
- Ignition module + `localhost.json` / `sepolia.json`; localhost deploy; `npx hardhat build --build-profile production`; Sepolia deploy with `--verify`.
- Record address/tx/block/compiler/verification URL in `deployments/sepolia.json`.
- Vercel: import repo, preset Vite, set env vars, deploy; verify deep link.
- README: setup, test, run, deploy, verify, Remix fallback, privacy boundary, demo script, Windows notes.

### Lane D — Remix fallback rehearsal
Same source/settings; deploy via Injected Provider; verify; record in `deployments/sepolia-remix-fallback.json`.

---

## 7. Scope: must / should / could / won't

**Must (core, ship first):** categorized submit + receipt, hero audit timeline, staff triage queue with assign + required resolution note + reopen, appeal, stats strip, role admin, honesty banners, tests, Sepolia verify.

**Should (ship if core is green):** search/filter + pagination, CSV export, QR/deep link, aging badges, print receipt.

**Could (only if time):** optional evidence file in IndexedDB with composite `keccak256(text, file)`, tab-open watcher with toasts, CSAT stub.

**Won't:** on-chain SLA/escalation, email/SMS/push, anonymity/ZK, upvoting, merge workflow, IPFS/Storacha, multisig, dark mode, on-chain history/factory/proxy, on-chain PII, tokenization.

**Cut line:** if the deadline is tight, drop Could first, then Should; never cut tests, verification, the timeline, or the honesty framing.

---

## 8. Blocking inputs

1. Sepolia RPC (Alchemy/Infura preferred; publicnode fallback).
2. Funded deployer key + admin address + staff address (separate wallets preferred).
3. Etherscan API key.
4. Confirmed deadline.

Local build + localhost demo need none of these; Sepolia deploy does.
