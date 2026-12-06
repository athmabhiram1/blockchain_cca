# College Complaint Management DApp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax. This document is a plan only; implementation has not started.

**Goal:** Build a seminar prototype where students submit synthetic complaint records, authorized staff move them through a small on-chain status flow, and anyone can read the current status.

**Architecture:** A Solidity registry stores complaint ID, reporter address, a digest of synthetic complaint text, status, and timestamps. The frontend stores synthetic text in the same browser's `localStorage`; status changes and events are public on Sepolia. Hardhat 3 is primary; Remix is an explicitly rehearsed fallback for the same Solidity source and settings.

**Tech Stack:** Solidity 0.8.28, OpenZeppelin Contracts 5.x `AccessControl`, Hardhat 3.8+ Ethers/Mocha toolbox, Node.js 22.13+, Ethers.js v6, React + Vite + MetaMask, Sepolia chain ID 11155111. Pin exact package versions, npm version (`packageManager` in `package.json`), and commit the lockfile when implementation starts. Use `npx hardhat test --coverage` for Hardhat 3 coverage; do not use the Hardhat 2 `hardhat coverage` task.

**Spec:** `docs/superpowers/specs/2026-12-04-college-complaint-dapp-design.md`. Background: `docs/research/college-complaint-dapp-research.md` and `docs/research/plan-gap-analysis.md`; those documents are research history, not a larger implementation scope.

**Requirement source:** The original case handout and grading rubric are not present in this directory. This plan maps only to the requirement supplied in the conversation. Before implementation, compare it with the official handout and add any rubric-specific acceptance criteria; do not infer extra requirements from the earlier feature survey.

## Global Constraints

- Demo records are fictional. Never enter real student names, IDs, phone numbers, accusations, or evidence.
- A direct wallet address, transaction, digest, status, and timestamp are public. Do not describe this demo as anonymous or as an approved institutional grievance portal.
- `Pending → UnderReview → Resolved → Closed`; only `STAFF_ROLE` may update or close. No other transitions.
- In this demo, `Closed` means staff marks a resolved case administratively complete; it is not student acknowledgement, an SGRC determination, or an end to any statutory appeal.
- `getComplaint(id)` is a public view. The UI builds the timeline from `ComplaintSubmitted` and `StatusUpdated` events; there is no on-chain history array or `getHistory()` function.
- The staff list discovers IDs from `ComplaintSubmitted` logs, then reads each current record through `getComplaint`. This event query exposes reporter-to-case linkage; the contract cannot classify external submissions, so the app must clearly instruct demo participants to use fictional records only.
- Complaint text lives in same-browser `localStorage` for synthetic demo records only. Missing local text must not hide the on-chain status.
- Hardhat and Remix use the same Solidity source, Solidity 0.8.28, optimizer enabled with 200 runs, explicit EVM target `cancun`, constructor arguments, and pinned OpenZeppelin version.
- Hardhat 3 uses ESM (`package.json` has `"type": "module"`) and `hardhat.config.ts`; keep its Node/package-manager versions and lockfile reproducible.
- The demo uses one initial admin and one initial staff address. This single-admin setup is only a role demonstration; it does not model institutional governance or production admin-key safeguards.
- Keep RPC/deployer/Etherscan credentials out of frontend code and version control. Frontend configuration may contain the public contract address, chain ID, and deployment block needed to query logs.
- No staking, fees, tokenization, public IPFS, SLA automation, reopen/appeal logic, categories, analytics, `Pausable`, or `ReentrancyGuard` in this scope.

## Review Focus

- Any caller can submit a nonzero digest; the new complaint starts in `Pending` and has a unique ID.
- A non-staff caller—including the admin address before it is granted `STAFF_ROLE`—cannot update or close a complaint; the contract reverts even if the frontend is bypassed.
- Staff can perform only `Pending → UnderReview`, `UnderReview → Resolved`, and `Resolved → Closed`; skipped, repeated, or direct `updateStatus(..., Closed)` transitions revert.
- A visitor without a connected signer can read a complaint by ID; the event timeline matches the state transitions.
- Staff can discover submitted IDs from `ComplaintSubmitted` logs and read each current record. If historical log retrieval fails, the UI reports the list issue and retains Track-by-ID as a fallback.
- If `localStorage` rejects a write after the transaction confirms, the UI still shows the confirmed complaint ID and on-chain status and explains that the browser copy was not saved.
- The Remix source compiles and deploys with the same compiler/optimizer/EVM settings as Hardhat; its address is recorded separately from the primary deployment.

---

## Files

```
contracts/ComplaintRegistry.sol                 # Canonical contract source.
contracts/ComplaintRegistry_flat.sol            # Generated only if Remix imports cannot resolve dependencies.
test/ComplaintRegistry.test.ts                   # Contract behavior and role tests.
hardhat.config.ts                                 # Hardhat 3 Ethers toolbox, compiler and networks.
package.json / package-lock.json                  # Pinned Hardhat toolchain and scripts.
.env.example / .gitignore                         # Non-secret template and ignored local secrets.
ignition/modules/ComplaintRegistry.ts             # Primary deployment module.
ignition/parameters/localhost.json                # Local initialAdmin and initialStaff addresses.
ignition/parameters/sepolia.json                  # Sepolia initialAdmin and initialStaff addresses.
scripts/export-abi.ts                             # Copy the compiled ABI into the Vite app.
deployments/sepolia.json                          # Primary Hardhat address and transaction metadata.
deployments/sepolia-remix-fallback.json            # Separate Remix fallback address and metadata.
frontend/package.json                             # Vite React app scripts/dependencies.
frontend/package-lock.json                        # Pinned frontend dependency tree.
frontend/src/App.jsx                              # Submit, Track, and Staff views.
frontend/src/lib/contract.js                      # Ethers provider, contract calls, digest and event reads.
frontend/src/lib/complaintAbi.json                 # Generated ABI; never hand-edited.
frontend/src/lib/demoStorage.js                   # Synthetic same-browser record storage and digest check.
frontend/src/styles.css                           # Small responsive demo styling.
frontend/.env.example                              # Public contract address, chain ID, and deployment block only.
README.md                                         # Setup, test, demo, privacy boundary, deployment and fallback steps.
docs/superpowers/specs/2026-12-04-college-complaint-dapp-design.md
```

## Contract Interface

- `enum Status { Pending, UnderReview, Resolved, Closed }`.
- `struct Complaint { uint256 id; address reporter; bytes32 contentHash; Status status; uint64 createdAt; uint64 updatedAt; }`.
- `submitComplaint(bytes32 contentHash) external returns (uint256 id)`: any wallet; reject `bytes32(0)`; allocate an ID; set `Pending`; emit `ComplaintSubmitted`.
- `updateStatus(uint256 id, Status newStatus) external`: `STAFF_ROLE` only; allow only `Pending → UnderReview` or `UnderReview → Resolved`; update `updatedAt`; emit `StatusUpdated`.
- `getComplaint(uint256 id) external view returns (Complaint memory)`: public read; unknown IDs revert `ComplaintNotFound`.
- `closeComplaint(uint256 id) external`: `STAFF_ROLE` only; allow only `Resolved → Closed`; for the demo this means staff marks a resolved case administratively complete, not that the student accepted the outcome; update `updatedAt`; emit `StatusUpdated`.
- `bytes32 public constant STAFF_ROLE = keccak256("STAFF_ROLE")`; `DEFAULT_ADMIN_ROLE` grants and revokes `STAFF_ROLE`. Constructor takes `initialAdmin` and `initialStaff`, validates neither is zero, then grants each role. The frontend reads `STAFF_ROLE()` and `hasRole()` from the ABI rather than duplicating role bytes.
- Use OpenZeppelin `AccessControl` and custom errors `ZeroAddress`, `ZeroContentHash`, `ComplaintNotFound`, and `InvalidTransition`. Use `AccessControlUnauthorizedAccount` for failed role checks.
- Events: `ComplaintSubmitted(uint256 indexed id, address indexed reporter, bytes32 contentHash)` and `StatusUpdated(uint256 indexed id, Status oldStatus, Status newStatus, address indexed actor)`.
- Keep current status in storage for `getComplaint`; do not duplicate the full event timeline in contract storage.

### Task 1: Contract and local tests

**Files:** `contracts/ComplaintRegistry.sol`, `test/ComplaintRegistry.test.ts`, `hardhat.config.ts`, `package.json`, lockfile.

**Interfaces:** Implement the Contract Interface above. Tests use separate admin, staff, and student accounts; the student role is not a contract role.

- [ ] Initialize Hardhat 3 with the official Ethers/Mocha toolbox and Node 22.13 or later; set ESM mode, pin exact package versions, and commit the lockfile. Confirm the selected Hardhat 3 / toolbox / Ignition versions are mutually compatible.
- [ ] Write tests first for: zero admin/staff constructor inputs reject; deploy assigns admin and staff roles; admin grant/revoke works and revoked staff loses update access; admin without `STAFF_ROLE` and an ordinary student cannot update/close; submit creates consecutive unique IDs beginning at 1 in `Pending`; zero digest rejects; unknown IDs revert `ComplaintNotFound`; public `getComplaint` returns stored fields without a signer; each of the three allowed status steps succeeds and emits the right event; skipped/repeated transitions and `updateStatus(..., Closed)` reject; close-before-resolve rejects; closed status is readable.
- [ ] Run the tests against a compiling minimal contract shell and confirm they fail on expected behavior assertions, not on missing files or compilation errors.
- [ ] Implement the contract API and transition checks; grant `DEFAULT_ADMIN_ROLE` to `initialAdmin` and `STAFF_ROLE` to `initialStaff` in the constructor via internal role grants.
- [ ] Run `npx hardhat test`; require every listed behavior to pass.
- [ ] Run `npx hardhat test --coverage`; review uncovered branches as a test-quality aid. Do not treat a percentage as a security certification.
- [ ] Add `scripts/export-abi.ts` to copy `artifacts/contracts/ComplaintRegistry.sol/ComplaintRegistry.json`'s ABI into `frontend/src/lib/complaintAbi.json`; regenerate after every contract interface change.

### Task 2: Remix fallback rehearsal

**Files:** canonical Solidity source, generated flattened source only if needed, `deployments/sepolia-remix-fallback.json`, README fallback section.

**Interfaces:** Same constructor and four external functions as Task 1. Remix deployment must not change the contract interface.

- [ ] Load the canonical source and version-pinned OpenZeppelin dependency in Remix. Remix can import npm dependencies directly; if that path fails during rehearsal, generate `ComplaintRegistry_flat.sol` from the canonical source and never edit it by hand.
- [ ] Compile with Solidity 0.8.28, optimizer 200, and the exact EVM target used by Hardhat. Confirm constructor arguments are `initialAdmin` and `initialStaff`.
- [ ] Connect Remix through Injected Provider to MetaMask on Sepolia; deploy with separate `initialAdmin` and `initialStaff` addresses.
- [ ] Exercise submit, public read, unauthorized update revert, authorized update, and close. Verify source through the Remix verification plugin or the equivalent Etherscan flow.
- [ ] Record the Remix address, deployment transaction, block, compiler settings, constructor addresses, and verification URL in its own manifest. Keep it separate from the primary Hardhat deployment.
- [ ] Keep a short recovery runbook: open Remix; load the pinned source; compile; select Injected Provider/Sepolia; enter admin and staff constructor arguments; deploy; update the frontend contract address and deployment block; verify and record the fallback deployment.

### Task 3: Minimal frontend and primary Sepolia deployment

**Files:** `frontend/package.json`, `frontend/package-lock.json`, `frontend/.env.example`, `frontend/src/App.jsx`, `frontend/src/lib/contract.js`, `frontend/src/lib/complaintAbi.json`, `frontend/src/lib/demoStorage.js`, `frontend/src/styles.css`, `ignition/modules/ComplaintRegistry.ts`, `ignition/parameters/localhost.json`, `ignition/parameters/sepolia.json`, `deployments/sepolia.json`.

**Interfaces:** `contract.js` imports the generated ABI and provides `connectProvider`, `getReadContract`, `getWriteContract`, `submitComplaint`, `getComplaint`, `updateStatus`, `closeComplaint`, `hasStaffRole`, `getComplaintEvents`, and `getSubmittedEvents`. `hasStaffRole` reads `STAFF_ROLE()` and calls `hasRole()`; `getComplaintEvents` combines submission and status-change events into a timeline; `getSubmittedEvents` supplies IDs found in public deployment logs. `demoStorage.js` provides `saveDemoText({ chainId, contractAddress, id, text, expectedHash })` and `readDemoText({ chainId, contractAddress, id, expectedHash })`.

- [ ] Add three simple views: Submit, Track by ID, and Staff Update. Staff Update lists IDs from this contract's public submission events. Label the whole app as a fictional-data demo; do not badge individual chain records as verified synthetic. Skip router/component-library setup unless needed for these views.
- [ ] Scaffold Vite React and add Ethers 6; configure `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`, and `VITE_DEPLOYMENT_BLOCK` without putting secrets in frontend variables.
- [ ] Connect Ethers v6 to the injected MetaMask provider. Show the current account and Sepolia chain; update the role display on `accountsChanged`, refresh chain state on `chainChanged`, and disable writes on the wrong chain. Keep `getComplaint` readable on Sepolia without requesting a signer; do not query the configured contract address on a different chain.
- [ ] Show a clear fictional-data-only notice before any submission. On submit, require nonempty demo text, compute `keccak256(toUtf8Bytes(exactEnteredText))`, submit the digest, wait for confirmation, parse `ComplaintSubmitted` for the ID, then save the synthetic text in `localStorage` under a key namespaced by chain ID, contract address, and ID. If local storage fails, preserve and show the confirmed transaction result and ID.
- [ ] On Track, call `getComplaint(id)` and query `ComplaintSubmitted` plus `StatusUpdated` logs from the deployment block for the timeline. Show local text only when its recomputed digest matches `contentHash`. If local text is missing or mismatched, show the on-chain status and say the demo details are unavailable in this browser.
- [ ] On Staff Update, query `ComplaintSubmitted` logs from the deployment block to list IDs, then load current records with `getComplaint`. Read `hasRole(STAFF_ROLE, account)` to control writes, offer only legal next actions, and rely on contract checks as the security boundary. If log retrieval fails, show a clear error and keep direct ID lookup available. Show transaction pending, confirmed, rejected, and reverted states; show Etherscan links on Sepolia and transaction hashes without explorer links on localhost.
- [ ] Configure the primary Sepolia contract through public address, chain ID, and deployment block settings. Never put deployer keys or private API credentials into `VITE_*` variables.
- [ ] Configure the Ignition module to take named `initialAdmin` and `initialStaff` parameters. Keep separate `localhost.json` and `sepolia.json` parameter files containing only public addresses; never store deployer private keys in them.
- [ ] Start a local node with `npx hardhat node`, deploy with `npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network localhost --parameters ignition/parameters/localhost.json`, and run the UI against chain ID 31337 with admin, staff, and student accounts.
- [ ] Run `npm run dev`; manually verify submit/read/update/close, wrong-chain write blocking, account/chain changes after connection, user-rejected transactions, event-query failure fallback, local text digest matching, and the missing-local-text fallback.
- [ ] Preflight the Sepolia RPC, wallet network, role addresses, and test ETH for admin/staff/student demo accounts. Recheck current faucet/provider requirements at rehearsal; do not depend on a fixed faucet amount or availability.
- [ ] Deploy through `npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network sepolia --parameters ignition/parameters/sepolia.json` with distinct admin and staff addresses; save the primary deployment manifest with chain ID, address, deploy transaction/block, actor addresses, compiler settings, source commit, and verification URL.
- [ ] Run `npx hardhat verify --network sepolia <address> <initialAdmin> <initialStaff>`; perform Submit → UnderReview → Resolved → Closed. Confirm public `getComplaint` reads and event timeline.

### Task 4: Demo package and fallback

**Files:** `README.md`, `deployments/sepolia.json`, `deployments/sepolia-remix-fallback.json`, optional `ppt/outline.md` and recording.

- [ ] README explains the case, four contract functions, role matrix, state flow, synthetic-only/localStorage limits, exact install/test/run steps, Sepolia address, transaction links, and Remix fallback steps.
- [ ] Prepare a short demo: student submits a synthetic case; visitor reads it by ID; a non-staff update fails; staff advances status and closes it; show event links and verified source.
- [ ] Prepare fallback materials: both deployment manifests, screenshots, and a clearly labeled recording. A local Hardhat node is a separate simulation with a separate address; do not present it as the Sepolia deployment.
- [ ] Add one slide on enterprise relevance: role-controlled updates and auditable state transitions are demonstrated; Sepolia is a public application testnet, not an institutional permissioned deployment. Keep tokenization explicitly out of scope.

## Stretch only after the acceptance criteria pass

- Add a simple status-count card or category label stored only in the local demo record.
- Add a copied case-ID/transaction receipt control.
- Add a short Slither scan and document its findings.

Do not add reopen, SLA automation, rate/stake limits, IPFS, identity verification, multisig/timelock, or a production backend to this seminar plan. Those change the scope and require separate designs.

## Timebox and cut line

The source plan is dated 4 December 2026 and the research note lists the event as 3–5 December. The earlier “three full days” and “deploy night before” assumptions are stale. If 5 December is the deadline, do this in order: contract + tests, Remix fallback rehearsal, minimum UI, primary Sepolia deployment, demo README. Drop stretch items and visual polish first. If less time remains, keep the working contract and rehearsed Remix path; do not add features.

## Primary references

- [Hardhat 3 setup](https://hardhat.org/docs/getting-started) and [Ethers/Mocha toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers).
- [Hardhat 3 coverage command](https://hardhat.org/docs/reference/edr-simulated-networks).
- [Hardhat Ignition deployment](https://hardhat.org/docs/guides/deployment/using-ignition); [OpenZeppelin AccessControl](https://docs.openzeppelin.com/contracts/5.x/access-control).
- [Remix source imports](https://remix-ide.readthedocs.io/en/latest/import.html), [deployment](https://remix-ide.readthedocs.io/en/latest/run.html), and [verification](https://remix-ide.readthedocs.io/en/latest/contract_verification.html).
- [Ethereum Sepolia guidance](https://ethereum.org/developers/docs/networks/); [event/storage read model](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/).
- [UGC student grievance regulations](https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf); [IPFS privacy guidance](https://docs.ipfs.tech/concepts/privacy-and-encryption/).
