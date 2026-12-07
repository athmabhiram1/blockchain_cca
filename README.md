# BMS Samadhan — College Complaint Management (Case Study 9)

![Solidity 0.8.28](https://img.shields.io/badge/solidity-0.8.28-363636)
![Hardhat 3](https://img.shields.io/badge/hardhat-3.24.0-yellow)
![Ethers v6](https://img.shields.io/badge/ethers-6.17.0-blue)
![Sepolia](https://img.shields.io/badge/network-sepolia-5aa9e6)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

A seminar demonstration dapp: students file categorized complaints, authorized
staff move each case through a fixed on-chain lifecycle
(`Pending → UnderReview → Resolved → Closed`), students can appeal a
resolution, and anyone can audit the full event trail. Built for a 3-day
blockchain seminar case study — it teaches role-gated state transitions,
content-hash privacy, and Ethers + React frontend patterns, **not** to replace
any real grievance system.

> **Fictional data only.** Only a `bytes32` hash of the complaint text, plus
> status, category, assignee, and timestamps, lives on-chain. The plaintext
> stays in the same browser's `localStorage` and never leaves the demo
> machine. Reporter addresses and every status change are **public** on-chain,
> so this is **NOT anonymous**. This is **NOT an official institutional
> grievance portal** — never enter real names, roll numbers, or real
> grievances. `Closed` means staff marked a case administratively complete in
> this demo — not student acknowledgement, not an SGRC ruling, and not the end
> of any statutory appeal.

## Contents

- [Live deployment](#live-deployment)
- [What it looks like](#what-it-looks-like)
- [Prerequisites](#prerequisites)
- [Run it yourself (5 minutes)](#run-it-yourself-5-minutes)
- [Environment setup](#environment-setup)
- [State machine](#state-machine)
- [Role matrix](#role-matrix)
- [Verification evidence](#verification-evidence)
- [Local demo](#local-demo)
- [Sepolia deploy](#sepolia-deploy)
- [Repo layout](#repo-layout)
- [Security notes / limitations](#security-notes--limitations)
- [Further docs](#further-docs)
- [License](#license)

## Live deployment

No install needed to look around — reading and tracking work with no wallet:

- **App:** https://frontend-ljobafi18-athmabhiram-gmailcoms-projects.vercel.app/?id=1
- **Contract (Sepolia):** [`0x42B56940EE357b2Ea5a3761c8D3dE399Ef331AF2`](https://sepolia.etherscan.io/address/0x42B56940EE357b2Ea5a3761c8D3dE399Ef331AF2#code) — ✅ verified source on Etherscan, deployed at block 12286733
- **Try it wallet-less:** open the app link above — complaint #1 (Hostel) loads straight from Sepolia with its full audit timeline. Filing or triaging needs MetaMask + a little Sepolia ETH.

## What it looks like

Home page — file a complaint, track it, see how the office handles it:

<img src="docs/report-figures-v3/fig09-home.png" width="800" alt="BMS Samadhan home page with hero, example case timeline, steps, and honest limits">

Track view — the full on-chain audit timeline for a complaint, plus the
proof box that verifies your text against the on-chain fingerprint:

<img src="docs/report-figures-v3/fig13-track.png" width="800" alt="Track view showing an 11-event audit timeline, proof match box, and appeal section">

Staff in action — a reasoned public note about to be recorded on-chain
(the confirm step before the transaction is signed):

<img src="docs/report-figures-v3/fig15-staff-note-confirm.png" width="800" alt="Staff case drawer with a written note and the public-note confirmation modal">

Contract checks — 47 tests green on every change:

<img src="docs/report-figures-v3/fig05-hardhat-test.png" width="800" alt="Terminal showing npx hardhat test with 47 passing">

## Prerequisites

- **Git**, **Node.js >= 22.13** and **npm** (repo pins Node `24.x`; check with
  `node --version` — [nodejs.org](https://nodejs.org))
- **MetaMask** browser extension — only needed to *file* or *triage*; reading
  and tracking work with no wallet at all
- **Windows users:** use PowerShell with separate commands (no `&&` on
  Windows PowerShell 5.1); line endings are normalized to LF via
  `.gitattributes`
- (Sepolia only) a funded Sepolia wallet — see [Sepolia deploy](#sepolia-deploy)

## Run it yourself (5 minutes)

New here? Start from zero — no blockchain experience needed:

```bash
# 0. Clone and enter
git clone https://github.com/athmabhiram1/blockchain_cca.git
cd blockchain_cca

# 1. Install the contract toolchain and prove it works
npm install
npx hardhat test            # 47 passing — the contract behaves as specified
```

```bash
# 2. Start a local chain (terminal 1 — leave it running)
npx hardhat node
```

```bash
# 3. Deploy the contract to it (terminal 2) and smoke-test end to end
npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network localhost --parameters ignition/parameters/localhost.json
node scripts/smoke-local.mjs   # ends with SMOKE OK
```

```bash
# 4. Run the frontend (terminal 3)
cd frontend
npm install
cp .env.example .env   # then fill VITE_CONTRACT_ADDRESS with the address Ignition just printed, VITE_CHAIN_ID=31337, VITE_DEPLOYMENT_BLOCK with its block
npm run dev            # then open the printed localhost URL
```

Now try the full loop in the browser: **Submit** a fictional complaint →
**Track** it by ID → open the **Staff** tab (import a Hardhat test account
into MetaMask to act as staff) → assign, remark, resolve → **appeal** as the
student → watch **close get blocked** → reopen → resolve → close. Every step
lands on-chain and appears in the Track timeline with actor, block, and
transaction hash.

Hardhat 3 commands. Coverage is `npx hardhat test --coverage` — there is no
separate `hardhat coverage` command.

## Environment setup

Secrets never live in the repo. Copy the templates and fill in real values:

```bash
# Contract side (Hardhat keystore preferred over .env)
cp .env.example .env   # then fill SEPOLIA_RPC_URL, SEPOLIA_PRIVATE_KEY, ETHERSCAN_API_KEY
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY
```

```bash
# Frontend side
cd frontend
cp .env.example .env   # then fill VITE_CONTRACT_ADDRESS, VITE_CHAIN_ID, VITE_DEPLOYMENT_BLOCK, VITE_RPC_URL
```

Rules: only **public** values go in `VITE_*` variables (contract address,
chain ID, deployment block, read-only RPC). Private keys go only in the
Hardhat keystore / root `.env`, which are git-ignored. The constructor
parameter files (`ignition/parameters/*.json`) hold only **public** admin /
staff addresses — never keys.

## State machine

Only staff (`STAFF_ROLE`) may move a case forward, one step at a time.
Students act only at submission (file + appeal).

```text
                     submitComplaint
                     (any wallet)
                         |
                         v
   +---------+    STAFF_ROLE    +-------------+    STAFF_ROLE    +----------+    STAFF_ROLE    +--------+
   | Pending | ───────────────> | UnderReview | ───────────────> | Resolved | ──────────────> | Closed |
   |  (0)    |  updateStatus    |     (1)     |  updateStatus    |   (2)    | closeComplaint  |  (3)   |
   +---------+   (0 → 1)        +-------------+    (1 → 2)       +----------+   (2 → 3)       +--------+
        ^                             ^                               |  ^                         |
        |                             |        reopenComplaint          |  | requestAppeal             | reopenComplaint
        |                             └───────────────────────────────┘  └─────────────────────────┘ (reporter only,
        └───────────────────────────────────────────────────────────────┘   sets appeal flag)      staff only)
                        reopen clears the appeal flag
```

Other transitions (skips, backwards moves, `updateStatus(..., Closed)`,
closing while an appeal is pending) all revert. A pending appeal blocks
`closeComplaint` until staff reopens the case.

## Role matrix

| Action | Student (any wallet) | Staff (`STAFF_ROLE`) | Admin (`DEFAULT_ADMIN_ROLE`) |
|---|---|---|---|
| `submitComplaint` | ✅ | ✅ (same as any wallet) | ✅ (same as any wallet) |
| `getComplaint` / read status | ✅ (public, no wallet needed via explorer) | ✅ | ✅ |
| `updateStatus` (Pending→UnderReview, UnderReview→Resolved) | ❌ reverts | ✅ | ✅ only if also granted `STAFF_ROLE` |
| `closeComplaint` (Resolved→Closed, blocked while an appeal is pending) | ❌ reverts | ✅ | ✅ only if also granted `STAFF_ROLE` |
| `reopenComplaint` (Resolved/Closed→UnderReview) | ❌ reverts | ✅ | ✅ only if also granted `STAFF_ROLE` |
| `setAssignee` (non-zero assignee must be staff) | ❌ reverts | ✅ | ✅ only if also granted `STAFF_ROLE` |
| `addRemark` (non-empty, ≤500 bytes) | ❌ reverts | ✅ | ✅ only if also granted `STAFF_ROLE` |
| `requestAppeal` (own case, Resolved/Closed) | ✅ own case | ✅ only if reporter | ✅ only if reporter |
| Grant / revoke `STAFF_ROLE` | ❌ | ❌ | ✅ (`grantRole` / `revokeRole`) |

## Verification evidence

| Check | Result |
|---|---|
| `npx hardhat test` | **47 passing, 0 failing** |
| `npx hardhat test --coverage` | **100.00% line / 100.00% statement** |
| Deterministic invariant fuzz | 250 random actions (incl. grant/revoke + submission spam) — no illegal state |
| Slither 0.11.6 (102 detectors) | **0 findings** |
| Local smoke test | Full lifecycle + appeal block + reopen + close; timeline asserted |

Full write-up: [docs/audit-report.md](docs/audit-report.md).
Threat model + honesty framing: [docs/security-notes.md](docs/security-notes.md).

## Local demo

Terminal 1 — start a local chain:

```bash
npx hardhat node
```

Terminal 2 — deploy the module to it:

```bash
npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network localhost --parameters ignition/parameters/localhost.json
```

Frontend:

```bash
cd frontend && npm install && npm run dev
```

Create `frontend/.env` with the localhost deployment address from the
Ignition output, plus `VITE_CHAIN_ID=31337` and the deployment block number.
If you change the contract and redeploy locally, delete
`ignition/deployments/chain-31337/` first — otherwise Ignition reuses the stale
deployment. Import one of the Hardhat test accounts into MetaMask to submit complaints
and act as staff. Never use these local test keys on mainnet or any public
network — they are public and hold no value.

Rehearsed 5-minute script (problem → submit → triage → resolve → appeal →
reopen → close → dashboard + wallet-less explorer read):
[docs/demo-script.md](docs/demo-script.md).

## Sepolia deploy

You need a funded Sepolia wallet (chain ID 11155111). Store secrets in
Hardhat's keystore — never commit them:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY
```

Then deploy and verify:

```bash
npx hardhat build --build-profile production
npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network sepolia --parameters ignition/parameters/sepolia.json --verify
npx hardhat verify --network sepolia <address> <initialAdmin> <initialStaff>
```

`<address>` is the deployed contract address printed by Ignition;
`<initialAdmin>` and `<initialStaff>` are the same addresses used in the
parameters file, in constructor order.

Record the deployment (address, tx, block, compiler settings, verification
URL) in `deployments/sepolia.json` — see
[deployments/README.md](deployments/README.md) and the example manifests.

If the Hardhat deploy path is unavailable on demo day, use the emergency
fallback: [docs/runbooks/remix-fallback.md](docs/runbooks/remix-fallback.md).

**Deploy the frontend** (Vercel): import the repo, preset `Vite`, build
`npm run build`, output `dist`, Node `24.x`; set `VITE_CONTRACT_ADDRESS`,
`VITE_CHAIN_ID=11155111`, `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL` in
Production + Preview. `vercel.json` already contains the SPA rewrite.

## Repo layout

```text
.
├── contracts/
│   └── ComplaintRegistry.sol      # ComplaintRegistry (AccessControl, status lifecycle)
├── ignition/
│   ├── modules/
│   │   └── ComplaintRegistry.ts   # Ignition deployment module
│   └── parameters/
│       ├── localhost.json         # Public constructor addresses for localhost
│       └── sepolia.json           # Public constructor addresses for Sepolia
├── scripts/
│   ├── export-abi.mjs             # Copies compiled ABI into the frontend
│   └── smoke-local.mjs            # End-to-end local smoke test (asserts timeline)
├── test/
│   ├── ComplaintRegistry.test.ts  # Behavior and security tests
│   └── Invariants.test.ts         # Deterministic state-machine invariants
├── frontend/                      # Vite React + Ethers v6 app
│   ├── src/lib/complaintAbi.json  # Generated ABI (via export-abi)
│   └── .env.example               # Public frontend config template
├── deployments/
│   ├── README.md
│   ├── sepolia.example.json
│   └── sepolia-remix-fallback.example.json
├── docs/
│   ├── audit-report.md            # Full contract audit write-up
│   ├── security-notes.md          # Threat model + honest-claims framing
│   ├── demo-script.md             # Rehearsed 5-minute demo
│   ├── archive/                   # Superseded planning notes
│   └── runbooks/
│       └── remix-fallback.md      # Emergency Remix deploy path
├── hardhat.config.ts
├── package.json / package-lock.json
├── LICENSE                        # MIT
└── README.md
```

## Security notes / limitations

- **Single-admin role demo, not institutional governance.** `DEFAULT_ADMIN_ROLE` starts on one address; real institutions need multisig or committee control.
- **No pause mechanism.** There is no circuit breaker if misuse is detected.
- **No ETH flows.** The contract neither accepts nor sends value; there is nothing to withdraw or lock.
- **Event-based audit trail.** `ComplaintSubmitted`, `StatusUpdated`, `RemarkAdded`, `AssigneeSet`, and `AppealRequested` record every creation, transition, note, assignment, and appeal; history is reconstructible from logs.
- **Role safety.** The last `DEFAULT_ADMIN_ROLE` holder cannot be revoked or renounce; a non-zero assignee must hold `STAFF_ROLE`; empty remarks are rejected; unknown IDs are rejected by `onlyExisting`.
- **Verified.** 47 tests, 100% line/statement coverage, deterministic invariant sequences, and Slither 0 findings. See [docs/audit-report.md](docs/audit-report.md).
- **Reporter-to-case linkage is public (disclosed tradeoff).** Anyone can map a reporter address to its complaints — acceptable for a synthetic demo, unacceptable for real grievances.
- **No rate limiting.** Any wallet can submit unlimited complaints; spam prevention is out of scope.
- **Synthetic data only.** Never submit real personal data — see the privacy boundary above.
- **Regulatory context.** India's UGC 2023 grievance regulations require an SGRC/appeal process this demo does not implement; obligations under the DPDP Act 2023 phase in from 13 May 2027. This demo satisfies neither — it is a teaching aid.

## Further docs

- Contract audit: [docs/audit-report.md](docs/audit-report.md)
- Security and honesty notes: [docs/security-notes.md](docs/security-notes.md)
- Finalized design & build plan: [docs/superpowers/plans/2026-12-06-finalized-build-plan.md](docs/superpowers/plans/2026-12-06-finalized-build-plan.md)
- Emergency Remix deploy path: [docs/runbooks/remix-fallback.md](docs/runbooks/remix-fallback.md)
- 5-minute live demo script: [docs/demo-script.md](docs/demo-script.md)
- Deployment manifests: [deployments/README.md](deployments/README.md)

## License

MIT — see [LICENSE](LICENSE).
