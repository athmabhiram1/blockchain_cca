# HANDOFF — BMS Samadhan frontend agent

Paste this whole file to the frontend agent as its briefing. It is self-contained:
everything the agent needs (repo, contract API, file map, gotchas, definition of done)
is in here. Backend is DONE and frozen — do not modify `contracts/`, `test/`,
`ignition/`, `scripts/`, or `hardhat.config.ts` without asking the owner first.

## 1. Project snapshot

- Repo: https://github.com/athmabhiram1/blockchain_cca.git, branch `main`
- What: "BMS Samadhan" — college complaint management dapp, seminar Case Study 9.
  Student files a categorized complaint (text hashed), staff triage/assign/resolve
  with reasoned notes, student can appeal, anyone reads state + full audit timeline.
- Stack: Solidity 0.8.28 + OpenZeppelin 5.6.1 on Sepolia (chain 11155111);
  frontend React 19 + Vite 8 + Ethers 6.17, plain CSS (no Tailwind/shadcn — deliberate).
- Machine: Windows, PowerShell, Node v24.11.0, npm 11.13.0. Local chain port 8545,
  Vite dev port 5173. PowerShell 5.1 has no `&&` — use separate commands.
- Working dir: `C:\Users\athma\OneDrive\Desktop\my projects\bms_blockchain_seminar\casestudy_cca`
  (repo root = this folder).

## 2. Backend: DONE (frozen, verified)

Contract `contracts/ComplaintRegistry.sol` (162 lines). Verified state, all committed:
- `npx hardhat test` → 47 passing, 0 failing (46 unit + 1 invariant suite)
- `npx hardhat test --coverage` → 100.00% line / statement
- Slither 0.11.6, 102 detectors → 0 findings
- Fresh Ignition localhost deploy; on-chain runtime bytecode == build artifact (exact match)
- `node scripts/smoke-local.mjs` → SMOKE OK (asserts timeline 1/5/2/1/1 with retries)
- Docs: `docs/audit-report.md`, `docs/security-notes.md`, `README.md`, `docs/demo-script.md`

### 2.1 Exact contract API (this is the ABI the UI must match)

- `enum Status { Pending, UnderReview, Resolved, Closed }` (0–3)
- `enum Category { Academic, Hostel, Facility, FeesAdmin, Other }` (0–4)
- `struct Complaint { uint256 id; address reporter; bytes32 contentHash; Category category; Status status; address assignee; uint64 createdAt; uint64 updatedAt; bool appealRequested; }`
  (tuple order matters — `normalizeComplaint` in `contract.js` reads `appealRequested` at index 8)
- `submitComplaint(bytes32 contentHash, Category category) → uint256 id` (any wallet, rejects zero hash; IDs start at 1)
- `updateStatus(uint256 id, Status newStatus)` STAFF only; ONLY Pending→UnderReview, UnderReview→Resolved. `updateStatus(id, Closed)` ALWAYS reverts.
- `closeComplaint(uint256 id)` STAFF only; ONLY from Resolved; reverts `AppealPending` while an appeal is open.
- `reopenComplaint(uint256 id)` STAFF only; from Resolved OR Closed → UnderReview; clears `appealRequested`.
- `setAssignee(uint256 id, address assignee)` STAFF only; `address(0)` = unassign; any non-zero assignee MUST hold STAFF_ROLE or it reverts `NotStaff`.
- `addRemark(uint256 id, bytes32 noteHash, string note)` STAFF only; rejects empty notes and notes > 500 bytes (`MAX_NOTE_LENGTH`); requires `keccak256(bytes(note)) == noteHash`. Notes are PUBLIC log data, not confidential.
- `requestAppeal(uint256 id)` — the REPORTER only, while Resolved or Closed; reverts if one is already pending; sets `appealRequested = true`; status does NOT change (staff reopen is the recourse).
- `getComplaint(uint256 id)` public view, no signer needed. `totalComplaints()` public view.
- Roles: `DEFAULT_ADMIN_ROLE` manages roles; `STAFF_ROLE` triages. Admin does NOT have STAFF powers unless separately granted (deliberate separation of duties — the UI must explain this). Last admin cannot be revoked/renounced; `grantRole` rejects `address(0)`.
- Events (the audit timeline): `ComplaintSubmitted(id, reporter, category, contentHash, createdAt)`, `StatusUpdated(id, oldStatus, newStatus, actor, updatedAt)`, `RemarkAdded(id, author, noteHash, note)`, `AssigneeSet(id, assignee, actor)`, `AppealRequested(id, reporter, requestedAt)`. Only `id` (+reporter/author/assignee/actor where shown) are indexed.
- Custom errors the UI must map to human text: `ZeroAddress, EmptyContentHash, UnknownComplaint, InvalidTransition, NotReporter, NoteTooLong, NoteHashMismatch, AppealPending, EmptyNote, NotStaff, CannotRevokeLastAdmin, CannotRenounceLastAdmin` (+ OZ `AccessControlUnauthorizedAccount`).

### 2.2 ABI source of truth

- `frontend/src/lib/complaintAbi.json` (41 entries, generated — NEVER hand-edit).
- Regenerate after any contract change: `node scripts/export-abi.mjs`.
- If contract source changes: `npx hardhat clean`, rebuild, retest, then wipe
  `ignition/deployments/chain-31337/` before redeploying (Ignition otherwise
  reuses the stale deployment — this exact staleness bug was caught and fixed once).

### 2.3 Local deployments (localhost only, ephemeral)

- Current fresh deploy: `0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0` (chain 31337).
- STALE address `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` predates the final
  refactor — DO NOT USE. `frontend/.env.local` (gitignored) still points at it;
  update it to the fresh address when resuming local work.
- Ignition: `npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network localhost --parameters ignition/parameters/localhost.json`
  (admin/staff = Hardhat accounts 0/1 — public test keys, never fund or reuse).
- Local Hardhat node may or may not still be running — restart with `npx hardhat node` if port 8545 is dead, then redeploy.

## 3. Frontend: current state (what exists, what is known-bad)

All files below are committed and were building green (`npm run build` exit 0,
173 modules). The read path was verified in a real browser (Playwright):
Track view rendered complaint #1 with timeline, proof box, and disabled appeal.

- `frontend/src/main.jsx` (9 lines) — React root.
- `frontend/src/App.jsx` (256) — wallet connect, chain guard, identity bar, setup panel, toasts, 4-view switch. Cleans up `accountsChanged`/`chainChanged` listeners.
- `frontend/src/lib/contract.js` (346) — ALL chain access lives here: `CONTRACT_ADDRESS/CHAIN_ID/DEPLOY_BLOCK/RPC_URL` from env; `configError()` (requires valid address AND `DEPLOY_BLOCK > 0`); `getReadProvider()` order = `VITE_RPC_URL` → injected wallet → publicnode fallback → `getDefaultProvider`; `ensureSepolia()` (handles 4902/4001); `queryChunked()` (≤2000-block windows, halves on error, throws if range > 2,000,000 or > 2000 chunks); `buildTimeline()` (merges all 5 events, sorts by blockNumber/logIndex, drops `removed`, attaches block timestamps); `normalizeComplaint()`; `legalNext()` (Pending→Start review, UnderReview→Mark resolved, Resolved→Reopen+Close, Closed→Reopen); `parseTxError()` maps every custom error; `extractSubmittedId()`.
- `frontend/src/lib/demoStorage.js` (65) — localStorage save/read, key `bms-samadhan:{chainId}:{address}:{id}`, `hashText/verifyText` (keccak256 of UTF-8 text). Never throws.
- `frontend/src/lib/caseFile.js` (82) — Export/Import portable case file (the two-laptop path). Import triple-checks: recomputed hash == JSON hash == live on-chain hash; never overwrites a different record.
- `frontend/src/lib/ui.jsx` (103) — StatusChip, CopyButton, ConfirmModal, Addr/Hash.
- `frontend/src/views/SubmitView.jsx` (368) — Describe → Review → Receipt; category select; live hash; busy guard; parses `ComplaintSubmitted` for the ID; receipt has Export + print.
- `frontend/src/views/TrackView.jsx` (391) — works WITHOUT wallet; `?id=` deep link, last-ID, default #1; 5-event hero timeline; proof match/missing/mismatch; reporter-only Appeal button with reason strings; Export.
- `frontend/src/views/StaffView.jsx` (604) — `hasRole(STAFF_ROLE)` gate; KPI strip; status/category/appeal/search filters; list/detail/actions; legal-next-actions only; resolve requires a note; close blocked with explanation while appeal pending; reopen from Resolved or Closed; assign (staff-only); import-case; explicit pending/confirmed/rejected states.
- `frontend/src/views/AdminView.jsx` (310) — contract card, RPC health, DEFAULT_ADMIN gate, grant/revoke STAFF_ROLE, roster, RoleGranted/Revoked feed.
- `frontend/src/styles.css` (241) — BMS theme: maroon #7A1C1C, navy #1B2A4A, paper #FAF7F2, gold #C9A227. GOLD FAILS body-text contrast (2.42:1) — rules/borders/large display only.
- `frontend/vercel.json` — SPA rewrite. `frontend/vite.config.js` — port 5173.
- Env: `frontend/.env.example` committed (template); `frontend/.env.local` gitignored, currently STALE (see 2.3).

### Known frontend defects (fix, do not work around)

1. Header/footer hardcode "Sepolia testnet / Sepolia 0xaa36a7" even when `VITE_CHAIN_ID=31337` — make network labels derive from config.
2. `favicon.ico` 404 — add one.
3. Timeline freshness: `eth_getLogs` can lag the chain head by ~2 blocks (observed on local node). After any write tx, RETRY the timeline fetch until the new event appears (see `scripts/smoke-local.mjs` retry loop — port that pattern to the UI). Never show a timeline without a stale/refreshing indicator.
4. `TrackView` line 91 imports `DEPLOY_BLOCK` dynamically (`await import`) — harmless but ugly; static import is fine.
5. `AdminView` role-feed queries `Number(DEPLOY_BLOCK) || 0` — inherits the deploy-block guard indirectly; ensure the setup panel blocks first.
6. Staff list is O(n) `getComplaint` calls — fine for demo scale; note it, don't over-engineer.

## 4. Rules the frontend agent must follow

1. Backend frozen — contract/test/ignition/scripts changes need owner approval.
2. Honest copy ONLY. Allowed: pseudonymous, tamper-evident, transparent, role-controlled, selectively auditable. FORBIDDEN: anonymous, confidential, GDPR/DPDP-compliant, official BMSIT&M portal, "closed = resolved", "hash makes it private". Banner text (use verbatim): "Demo only. Use fictional complaints. Records are public and pseudonymous; do not enter real names, IDs, or accusations. This is not an official institutional grievance portal."
3. `Closed` = staff marked a resolved case administratively complete — NOT student acceptance, NOT an SGRC decision, NOT the end of appeal.
4. Never put secrets in `VITE_*`. Only address/chain/block/RPC-URL.
5. Ethers v6 specifics: `await provider.getSigner()` (async); `(await provider.getNetwork()).chainId` is a BIGINT — compare with `BigInt`; `keccak256(toUtf8Bytes(text))` (never raw strings); read contract on provider, write on signer; `await tx.wait()`.
6. No new on-chain features, no IPFS/Storacha (rejected — hosts dead, public anyway), no tokens, no dark mode, no analytics. Scope tiers live in the finalized plan §7.
7. Keep BMS theme tokens; gold never for body text; status never color-alone (always label text).

## 5. What is LEFT (remaining work)

1. **Frontend completion (the main job):** fix defects §3.1–6; full click-through on localhost (submit → track → unauthorized-update-reverts → assign → note → resolve → appeal → close-blocked → reopen → resolve → close → timeline + export/import across twolover browsers); `npm run build` green; Playwright read-path re-check.
2. **Sepolia deploy (BLOCKED on owner):** needs RPC URL, funded deployer key, admin + staff addresses (separate wallets), Etherscan key. Then: production build → Ignition deploy `--verify` → record in `deployments/sepolia.json` → point frontend env at it → repeat click-through on Sepolia → Etherscan source check.
3. **Vercel deploy:** preset Vite, build `npm run build`, output `dist`, Node 24.x, set the four `VITE_*` vars (Production + Preview); verify `?id=` deep link.
4. **Demo rehearsal:** follow `docs/demo-script.md` (5 min); one-browser MetaMask account switching; Export/Import for two laptops; pre-save tx hashes + Etherscan URLs + 60s recording; seed known complaint #1.
5. **Report (later stage, owner-owned):** formatting/evaluation pass is explicitly deferred — do not start it.

## 6. Command cheat sheet

```bash
npx hardhat test | npx hardhat test --coverage | node scripts/export-abi.mjs
npx hardhat node   # terminal 1
npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network localhost --parameters ignition/parameters/localhost.json  # terminal 2
node scripts/smoke-local.mjs
cd frontend; npm install; npm run dev | npm run build
```

## 7. Key references (read in this order)

1. `docs/superpowers/plans/2026-12-06-finalized-build-plan.md` §4 (frontend spec), §5 (honest claims), §7 (scope tiers)
2. `docs/security-notes.md` (threat table + audit evidence)
3. `docs/audit-report.md` (invariants, findings H-1…H-6, accepted risks I-1…I-9)
4. `docs/demo-script.md` (what the demo must show)
5. `frontend/src/lib/contract.js` (chain-access patterns — reuse, don't reinvent)
