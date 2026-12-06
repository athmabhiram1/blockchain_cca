# Remix-vs-Hardhat 48h Decision Record (6 Dec 2026)

Question: for the Case 9 complaint dapp with <2 days and agent-written code, is Remix the main contract pipeline or the fallback?
Method: 3 parallel adversarial lanes (Remix-as-main probe, Hardhat-3 fast-track probe, deployment-agnostic frontend/extras probe), each with a falsification brief. Environment fact: `node --version` → v24.11.0, npm 11.13.0; case folder is docs-only (clean slate).

## Verdict (decided): Hardhat 3 primary, Remix does the hour-1 de-risk deploy + stays the emergency fallback

- The Dec-4 core-plan architecture **survived falsification** — both pipeline lanes corroborate it with primary docs. No re-architecture.
- The single biggest Hardhat risk (Node ≥22.13 on student Windows, 1–4h or fatal) is **already cleared**: Node v24.11.0 installed. That fact flips the cost math vs the Dec-4 assessment.
- Remix-as-main is genuinely viable for this contract shape (~1–3h zero-to-deployed, Solidity Unit Testing covers roles + revert tests, OZ imports fine pinned, verification works), but its failure modes (ephemeral IndexedDB workspace, no coverage number for the report, manual repeatability, API-key UX bug) are exactly what a prize report gets graded on. Agents also can't drive a browser IDE reliably; they CAN run `npx hardhat test` in a loop.
- So: Remix deploys the draft contract on day 1 (kills faucet/RPC/verify risk early), Hardhat carries tests + coverage + git + final deployment. Remix remains the rehearsed emergency redeploy.

## Lane evidence (each claim sourced)

**Remix-as-main probe** — Solidity Unit Testing plugin runs `*_test.sol` with beforeEach/Assert/TestsAccounts; reverts via try/catch + Assert.ok(false) (no expectRevert). Sources: remix unittesting + assert_library + unittesting_examples + CLI docs. OZ imports auto-resolve via unpkg but bare imports are non-reproducible — pin `@openzeppelin/contracts@5.x` + solc 0.8.20+ (Remix security page + OZ forum tags-vs-master warnings). Sepolia deploy via Injected Provider; verify via plugin (Sourcify/Etherscan/Blockscout); top failures: bytecode-mismatch err_code_2 (compiler/optimizer/runs/metadata or flatten mismatch) and the API-key re-save bug (remix issue #6594). Cannot do: CI, coverage, version control (IndexedDB loss), team repeatable deploys. What would overturn: pinned OZ 5.x failing on current app.remix.live, or Tests unable to assert the two required reverts.

**Hardhat-3 fast-track probe** — Requirement Node ≥22.13 + pnpm recommended (hardhat getting-started; Ignition getting-started). Windows WSL2 recommendation + nvm-windows traps (uninstall-first, mklink admin, C:\nvm4w) — all moot here (Node 24 present). Init: `npx hardhat --init` (Mocha+Ethers template), `npx hardhat test`, `npx hardhat test --coverage` (built-in). Toolbox: `@nomicfoundation/hardhat-toolbox-mocha-ethers`. Ignition module `m.contract("CollegeComplaint", [])`; deploy localhost then `--network sepolia --verify`; keystore for secrets; Etherscan mirrors same flow. First-timer traps are all Hardhat-2-isms (compile→build, vars, waffle) — greenfield avoids them. Estimate on clean machine: 20–45 min to green coverage + 30 min Sepolia+verify with faucet+keys. Falsification found FOR Hardhat: stable-blog leaner install + one-command scaffold; consensus Remix=instant prototype, Hardhat=real dapps with tests. What would overturn: timed student run of init→tests→Sepolia verify <90 min on native Windows.

**Frontend/extras probe (deployment-agnostic)** — `ADDR + ABI` in one config is the entire Remix-vs-Hardhat boundary. Ethers v6: BrowserProvider, read vs write instances, queryFilter timelines (bound ranges), chain guard 11155111, switch-on-4902 pattern (EIP-3326). shadcn vs plain CSS for 48h: **plain CSS wins** — shadcn init (Tailwind v4, @/ alias, CLI churn) risks agent merge conflicts; only adopt if one agent pre-bakes the template. Extras ranked: #1 on-chain status timeline (high prize, ~1 agent-hr, read-only), #2 staff dashboard filter + one-click actions (high, pure frontend); cut: upvotes, IPFS attachments (hash-string only), anonymity/ZK, analytics. Robustness: dual-RPC, try/catch reads with stale badge, never blank on failed getLogs, pre-fund wallets night before (drips are 12/24h, frequently down), pre-save tx hashes + default complaint #1.

## Amendments to the Dec-4 core plan (nothing else changes)

1. Node risk retired (v24.11.0 confirmed) — Hardhat setup goes in hour 1, no WSL detour.
2. New hour-1 milestone: draft `.sol` → Remix → Sepolia deploy + verify (de-risks faucet/RPC/verify on day 1; throwaway address, final deploy stays Ignition).
3. Frontend: plain CSS per probe (designer's BMS Samadhan name + layout spec kept; shadcn install dropped).
4. Extras locked: timeline + staff-dashboard filter only.
5. Skip duplicate Remix Solidity tests (Hardhat's 14 Mocha tests are the evidence; Remix path is deploy+verify rehearsal only).

## Build sequence (agent lanes, in order)

1. Contract + 14 Mocha tests → `npx hardhat test --coverage` green (lane: fixer).
2. Remix hour-1 deploy of the draft (de-risk; record address separately).
3. Ignition Sepolia deploy + `verify` (distinct admin/staff addresses; manifest).
4. Vite frontend (Submit/Track/Staff, plain CSS, TxLink + stat tiles) against Sepolia.
5. Demo package: README, 8-slide PPT, 5-min script, fallback kit (hashes, screenshots, 60s recording).
