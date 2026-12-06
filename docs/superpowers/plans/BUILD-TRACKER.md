# Build Tracker — BMS Samadhan (Case 9 College Complaint DApp)

Plan: `docs/superpowers/plans/2026-12-04-college-complaint-dapp-core.md`
Spec: `docs/superpowers/specs/2026-12-04-college-complaint-dapp-design.md`

## Lanes (parallel, disjoint write scopes)

| Lane | Owner | Scope | Status |
|------|-------|-------|--------|
| A | fixer | Root Hardhat 3 project: `contracts/`, `test/`, `hardhat.config.ts`, root `package.json`, `ignition/`, `scripts/`, `.gitignore`, `.env.example` | dispatched |
| B | designer | `frontend/` entirely (Vite React + Ethers v6 + plain CSS, BMS theme) | dispatched |
| C | fixer | `README.md`, `docs/runbooks/remix-fallback.md`, `docs/demo-script.md`, deployment manifest templates | dispatched |

## Reconciliation (orchestrator, after lanes return)
- [ ] Run `npx hardhat test` — all green
- [ ] Run `npx hardhat test --coverage`
- [ ] Run `scripts/export-abi.ts` → overwrite `frontend/src/lib/complaintAbi.json` with real artifact ABI; diff vs hand-authored
- [ ] `cd frontend && npm install && npm run build` — success
- [ ] Local end-to-end: `npx hardhat node` + Ignition deploy localhost + UI manual smoke
- [ ] Review user-facing copy (designer is weak at copy)
- [ ] Single git commit

## Manual step (user, needs funded wallet)
- Sepolia deploy + verify: `npx hardhat ignition deploy ignition/modules/ComplaintRegistry.ts --network sepolia --parameters ignition/parameters/sepolia.json` then `npx hardhat verify ...`
