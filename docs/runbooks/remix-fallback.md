# Remix fallback runbook (emergency Sepolia deploy)

## Recovery checklist

- [ ] `contracts/ComplaintRegistry.sol` source available (backed up outside Remix)
- [ ] OpenZeppelin import version pinned (never `master`), noted below
- [ ] Compiler 0.8.28, optimizer 200 runs, EVM version `cancun` — matches `hardhat.config.ts`
- [ ] MetaMask on Sepolia (chain ID 11155111) with enough SepoliaETH
- [ ] Constructor addresses ready: `initialAdmin`, `initialStaff`
- [ ] Deployed address, tx hash, and block number recorded
- [ ] Contract verified (Remix verification plugin) and URL recorded
- [ ] `deployments/sepolia-remix-fallback.json` filled in (kept separate from the primary manifest)
- [ ] Remix source backed up (browser IndexedDB can be lost)

## 1. Load the source

1. Open [Remix IDE](https://remix.ethereum.org/).
2. Create `contracts/ComplaintRegistry.sol` in the File Explorer and paste the repo's contract source verbatim.
3. The contract imports OpenZeppelin Contracts 5.x, e.g. `@openzeppelin/contracts/access/AccessControl.sol`. In Remix, resolve this via a pinned release import, for example `@openzeppelin/contracts@5.x/...` with the exact version filled in — never track the `master` branch, which can change under you and break compilation or verification.

## 2. Match the compiler settings exactly

1. Open the **Solidity Compiler** tab.
2. Set **Compiler version** to `0.8.28` (exact, not a nightly).
3. Enable **optimization**, runs = `200`.
4. Set **EVM version** to `cancun`.
5. Compile `ComplaintRegistry.sol`.

> These MUST match the Hardhat config (`0.8.28`, optimizer 200 runs, `evmVersion: cancun`). Any mismatch produces different bytecode and verification fails with `err_code_2 unable to locate matching bytecode`.

## 3. Deploy via injected provider

1. Open **Deploy & Run Transactions**.
2. Set **Environment** to `Injected Provider - MetaMask`.
3. Confirm MetaMask shows **Sepolia**, chain ID `11155111`. If not, switch networks before proceeding.
4. Select `ComplaintRegistry` in the contract dropdown.
5. Enter constructor arguments in order: `initialAdmin` (admin address), then `initialStaff` (staff address).
6. Click **Deploy**, confirm the transaction in MetaMask, and wait for confirmation.
7. Copy the deployed **address**, **transaction hash**, and **block number**.

## 4. If imports fail: flatten

1. If Remix cannot resolve the OpenZeppelin imports, produce a flattened file `ComplaintRegistry_flat.sol` (e.g. via `npx hardhat flatten` on a machine with dependencies, or the Remix Flattener plugin).
2. The flattened file must contain exactly one `// SPDX-License-Identifier:` header — delete duplicates.
3. Keep inheritance order base-before-derived (e.g. OpenZeppelin base contracts before `ComplaintRegistry`).
4. Compile the flattened file with the same settings from step 2.
5. Never hand-edit the flattened file's logic — it is a mechanical concatenation used only for deployment/verification.

## 5. Verify the contract

1. Open the Remix **Contract Verification** plugin (under Plugin Manager if not visible).
2. Choose a target: Etherscan (Sepolia), Sourcify, Blockscout, or Routescan — Etherscan Sepolia is the default for the demo.
3. You need an API key for Etherscan verification: paste it under the plugin's **Settings** (get one from Etherscan; free tier suffices).
4. Submit verification with the exact compiler settings from step 2 and the constructor addresses from step 3.
5. Copy the resulting **verification URL** (e.g. the Etherscan contract page showing a green checkmark).

## 6. Record the deployment

Create `deployments/sepolia-remix-fallback.json` (copy `deployments/sepolia-remix-fallback.example.json`) and fill in:

- `address`, `deployTx`, `deployBlock`
- `initialAdmin`, `initialStaff` (constructor addresses used)
- `compiler` (`0.8.28`), `optimizerRuns` (`200`), `evmVersion` (`cancun`)
- `verified` (`true`/`false`), `verificationUrl`
- `sourceCommit` (git SHA of the contract source used, or `"remix-browser"` if deployed from an uncommitted paste — then back up the pasted source)

Keep this file **separate** from the primary Hardhat manifest (`deployments/sepolia.json`). See [deployments/README.md](../../deployments/README.md). Never overwrite one with the other — if both paths were used, both manifests must exist so judges can tell which address is live.

## 7. Back up the Remix source

Remix stores workspace files in browser IndexedDB, which can be wiped by cache clears or profile changes. After deploying, download a backup (File Explorer → right-click → Download, or zip the workspace) and store it alongside the repo or in shared drive. Confirm the backup compiles before closing the browser.
