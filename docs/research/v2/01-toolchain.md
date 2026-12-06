# 01 — Toolchain verification (Hardhat 3 + Ethers v6 + Vite + Sepolia) — Dec 2026

> Scope: exact current facts so a <2-day build does not fail on version/API drift. Every claim cites its primary source. `UNVERIFIED` = could not confirm from a primary source today.

## 1. Hardhat 3 project setup (TypeScript + Ethers)

- Init command is `npx hardhat --init` (NOT `npx hardhat init`; the old form is gone). Interactive wizard prompts: version "Hardhat 3", directory, project type, install deps. Non-interactive: `npx hardhat --init --template <name>`; list with `npx hardhat --init --templates`. Source: https://hardhat.org/docs/getting-started , https://hardhat.org/docs/tutorial/setup.md
- For this stack select project type **"A TypeScript Hardhat project using Mocha and Ethers.js"** (the default template is `node-test-runner-viem`, which is viem-based — do NOT accept defaults blindly). Source: https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md , https://hardhat.org/docs/getting-started.md
- Prerequisite: **Node.js ≥ v22.13.0** (pnpm recommended but npm works). Project Node v24.11.0 satisfies this. On Windows the C++ redistributable runtime is also required. Source: https://hardhat.org/docs/getting-started.md , https://hardhat.org/docs/tutorial/setup.md
- Toolbox package name CONFIRMED: **`@nomicfoundation/hardhat-toolbox-mocha-ethers`**. Manual install: `npm install --save-dev @nomicfoundation/hardhat-toolbox-mocha-ethers`. Current stable **4.0.0** (npm registry, `latest`). Source: https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md , https://registry.npmjs.org/@nomicfoundation/hardhat-toolbox-mocha-ethers/latest
- `hardhat` current stable **3.24.0** (`latest` tag). Toolbox 4.0.0 peer-requires `hardhat ^3.8.0`, `ethers ^6.14.0`, `mocha ^12.0.0`, `chai >=5.1.2 <7`. Install the toolbox and let it pull peers; add `ethers`, `chai`, `mocha`, `@types/mocha`, `@types/chai` per the manual-setup guide if missing. Source: https://registry.npmjs.org/hardhat/latest , https://registry.npmjs.org/@nomicfoundation/hardhat-toolbox-mocha-ethers/latest , https://hardhat.org/docs/guides/testing/using-ethers
- Bundled plugins inside the toolbox (auto-installed as peer deps) CONFIRMED: `@nomicfoundation/hardhat-ethers`, `-ethers-chai-matchers`, `-ignition`, `-ignition-ethers`, `-keystore`, `-mocha`, `-network-helpers`, `-typechain`, `-verify`, plus `@nomicfoundation/ignition-core`. No separate install of `@nomicfoundation/hardhat-ignition` / `-ignition-ethers` needed when the toolbox is used. Source: https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md
- Minimal working `hardhat.config.ts` for this seminar (Solidity 0.8.28, optimizer runs 200, cancun; localhost + sepolia). Pattern assembled from the official config reference + Sepolia tutorial (which uses `type: "http"`, `url`, `accounts`) + `configVariable` for secrets; `chainType: "l1"` appears in current official templates and is accepted on `http` networks:
```ts
import { configVariable, defineConfig } from "hardhat/config";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  networks: {
    localhost: { type: "http", chainType: "l1", url: "http://127.0.0.1:8545" },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
    },
  },
  verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } },
});
```
Sources: https://hardhat.org/docs/reference/configuration.md (config shape), https://hardhat.org/docs/tutorial/deploying.md (sepolia `type:"http"` block), https://hardhat.org/docs/tutorial/verifying.md (`verify.etherscan.apiKey` + `chainType:"l1"`), https://hardhat.org/docs/guides/configuration-variables (`configVariable`), https://cdn.jsdelivr.net/npm/hardhat@3.18.0/templates/02-mocha-ethers/hardhat.config.ts (template with `chainType`)
- Solidity 0.8.28 is a valid pinned choice (released 2024-10-09; still listed on Etherscan solc versions). Latest solc as of Nov 2026 is **0.8.39** — do NOT float to latest mid-seminar. Note: solc ≥0.8.30 defaults EVM to `prague`; pinning `evmVersion: "cancun"` explicitly is therefore required to keep the proposed setting. Sources: https://www.soliditylang.org/blog/category/releases/ , https://etherscan.io/solcversions , https://github.com/argotorg/solidity/blob/develop/Changelog.md
- OpenZeppelin Contracts current stable **5.6.1** (`latest`); `5.x` import path `import { AccessControl } from "@openzeppelin/contracts/access/AccessControl.sol"` confirmed. Role pattern: `bytes32 public constant X_ROLE = keccak256("X_ROLE")`, `_grantRole` in constructor, `onlyRole` modifier, `DEFAULT_ADMIN_ROLE` is admin of all roles by default. Sources: https://registry.npmjs.org/@openzeppelin/contracts/latest , https://docs.openzeppelin.com/contracts/5.x/access-control , https://docs.openzeppelin.com/contracts/5.x/api/access

## 2. ESM requirements

- Hardhat 3 is ESM-first; `package.json` MUST contain `"type": "module"` (error HHE13 otherwise). `hardhat.config.ts` must be an ES module using `import`/`export default defineConfig(...)`. Source: https://hardhat.org/docs/reference/errors.md , https://hardhat.org/docs/migrate-from-hardhat2/guides/migrate-to-esm.md
- `tsconfig.json`: set `compilerOptions.module` to an ESM-compatible value (`"node20"` per official guide; community migrations also use `"nodenext"`/`"esnext"` + matching `moduleResolution`). Source: https://hardhat.org/docs/migrate-from-hardhat2/guides/migrate-to-esm.md
- Relative imports in ESM MUST include the file extension (`./helper.js`, not `./helper`); `__dirname`/`__filename` do not exist — use `import.meta.dirname` / `import.meta.filename`. Tests/scripts default to ESM; a legacy file can be kept as `.cjs`, and a `.cjs` file must load Hardhat via `await import("hardhat")`. Source: https://hardhat.org/docs/migrate-from-hardhat2/guides/migrate-to-esm.md
- `.ts` config/tests resolve imports through native ESM (tsx/Node loader); keep `import hre from "hardhat"` / `import { network } from "hardhat"` forms from the docs verbatim. Source: https://hardhat.org/docs/guides/testing/using-ethers , https://hardhat.org/docs/migrate-from-hardhat2/guides/migrate-to-esm.md

## 3. Test pattern in Hardhat 3 (Mocha + Ethers)

- Install path: toolbox already bundles `@nomicfoundation/hardhat-ethers`, `-mocha`, `-ethers-chai-matchers`, `-network-helpers`, `-typechain`. Manual-add alternative is documented with explicit plugin list in config `plugins: [...]`. Source: https://hardhat.org/docs/guides/testing/using-ethers , https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md
- Connection pattern (NOT `hre.ethers`): `const { ethers, networkHelpers } = await hre.network.create();` (default import `hre`) or `const { ethers } = await network.create();` (named import). `network.create("mainnet")` selects a named network; `{ chainType: "op" }` selects a chain type. Source: https://hardhat.org/docs/guides/testing/using-ethers
- One full minimal test (official guide, verbatim shape):
```ts
import { expect } from "chai";
import hre from "hardhat";
const { ethers } = await hre.network.create();
describe("Counter", function () {
  it("Should emit the Increment event when calling the inc() function", async function () {
    const counter = await ethers.deployContract("Counter");
    await expect(counter.inc()).to.emit(counter, "Increment").withArgs(1n);
  });
});
```
Source: https://hardhat.org/docs/guides/testing/using-ethers
- Signers: `await ethers.getSigners()`, `await ethers.getSigner(addr)`, `await ethers.getImpersonatedSigner(addr)`; constructor args `ethers.deployContract("Counter", [42])`; alt signer `ethers.deployContract("Counter", [], deployer)`; `ethers.getContractAt("Counter", addr)`; `networkHelpers.loadFixture(fn)`, `impersonateAccount`, `setBalance`. Revert assertion `.to.be.revertedWith("...")` comes from the chai-matchers plugin. Source: https://hardhat.org/docs/plugins/hardhat-ethers.md , https://hardhat.org/docs/guides/testing/using-ethers
- Chai + matchers CONFIRMED available: `chai` import in tests; matchers plugin `@nomicfoundation/hardhat-ethers-chai-matchers` is in the toolbox bundle (`.to.emit(...).withArgs`, `.revertedWith`); `anyValue` needs an extra explicit install (`npm install --save-dev @nomicfoundation/hardhat-ethers-chai-matchers`, import from `@nomicfoundation/hardhat-ethers-chai-matchers/withArgs`). Source: https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md , https://hardhat.org/docs/guides/testing/using-ethers
- Run: `npx hardhat test` (all), `npx hardhat test mocha` (ethers/mocha only), `npx hardhat test test/Counter.ts` (single file), `--grep`/`--grep-exclude` filtering. Source: https://hardhat.org/docs/guides/testing/using-ethers

## 4. Ignition

- Import path CONFIRMED: `import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";`. Module shape: `export default buildModule("Apollo", (m) => { const apollo = m.contract("Rocket", ["Saturn V"]); m.call(apollo, "launch", []); return { apollo }; });`. Parameterised: `m.contract("Rocket", [m.getParameter("name", "Saturn V")])`; required-only: `m.getParameter("owner")`. Source: https://hardhat.org/ignition/docs/getting-started , https://hardhat.org/ignition/docs/guides/creating-modules.md (via search extract)
- Parameter JSON file (JSON5 also accepted), keyed by module id, `$global` key for shared params; bigint as `"1000000000000000000n"` string:
```json
{ "Apollo": { "name": "Saturn V" } }
```
Deploy with `npx hardhat ignition deploy ignition/modules/Apollo.ts --network sepolia --parameters ./ignition/parameters.json`. Source: https://hardhat.org/ignition/docs/guides/deploy.md
- Deploy commands CONFIRMED: local ephemeral `npx hardhat ignition deploy ignition/modules/Counter.ts`; persistent local node: `npx hardhat node` in one terminal + `--network localhost` in another; Sepolia: `--network sepolia`. Re-running is a no-op (state remembered); `--reset` wipes state; `--deployment-id <id>` customises folder; `--verify` verifies on Etherscan in the same run; `--strategy basic`; `--write-localhost-deployment`. Source: https://hardhat.org/docs/tutorial/deploying.md , https://hardhat.org/ignition/docs/reference/cli-commands.md
- Output/artifact location CONFIRMED: `ignition/deployments/chain-<chainId>/` (Sepolia: `ignition/deployments/chain-11155111/`), containing `deployed_addresses.json` (`{ "Module#Future": "0x..." }`), `journal.jsonl`, `artifacts/<Module#Future>.json`, `build-info/`. Commit `ignition/deployments/` (at minimum `deployed_addresses.json`) to version deployments. Source: https://hardhat.org/ignition/docs/explanations/deployment-artifacts.md , https://hardhat.org/ignition/docs/guides/deploy.md , https://hardhat.org/docs/guides/deployment/using-ignition.md
- Programmatic deploy in scripts: `const connection = await hre.network.create(); const { apollo } = await connection.ignition.deploy(Module, { parameters: "/abs/path/parameters.json" })`; ethers-flavoured results expose `.getAddress()`. UNVERIFIED as a first-party tutorial snippet (attested via community migration guide, same API as CLI reference). Source: https://hardhat.org/ignition/docs/reference/cli-commands.md ; UNVERIFIED: exact script-options schema page

## 5. Verification + keystore

- `npx hardhat verify --network sepolia <ADDRESS> "<ctorArg1>" ...` CONFIRMED for a contract with constructor args (args appended positionally). Config prerequisite `verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } }`. Alternative one-step: `npx hardhat ignition deploy <module> --network sepolia --verify`. Programmatic: `verifyContract({ address, constructorArgs, provider: "etherscan" }, hre)` from `@nomicfoundation/hardhat-verify/verify`. Gotcha: default build profile for verification is `production` — build with `npx hardhat build --build-profile production` before verifying, or verification bytecode-matching can fail. Source: https://hardhat.org/docs/plugins/hardhat-verify.md , https://hardhat.org/docs/tutorial/verifying.md
- `npx hardhat keystore set <KEY>` CONFIRMED (prompts for keystore password on first use, stores encrypted in home dir; `keystore path` shows location). Full management set: `keystore list | get <k> | delete <k> | rename <o> <n> | change-password | path`, each with `--dev` flag for the password-less dev keystore (non-sensitive local values only). `configVariable("X")` resolves env var first, keystore second (env takes precedence since 3.0.11). Source: https://hardhat.org/docs/plugins/hardhat-keystore.md , https://hardhat.org/docs/guides/configuration-variables , https://blog.nomic.foundation/how-to-manage-config-values-and-secrets-safely-in-hardhat-3/
- Old `npx hardhat vars set/get/list/delete` is GONE in Hardhat 3 (that was Hardhat 2; v2 docs kept for reference only) — use `keystore` + `configVariable`. Source: https://hardhat.org/docs/guides/configuration-variables , https://v2.hardhat.org/hardhat-runner/docs/guides/configuration-variables (v2, superseded)

## 6. Coverage

- `npx hardhat test --coverage` CONFIRMED correct for combined Solidity + TypeScript coverage; splits: `npx hardhat test solidity --coverage`, `npx hardhat test nodejs --coverage` (ethers/mocha tests run under the `nodejs` runner). Markdown summary in terminal; LCOV + HTML under `coverage/`. Source: https://hardhat.org/docs/tutorial/coverage.md
- Bare `npx hardhat coverage` / `hardhat coverage` is NOT a Hardhat 3 command — no such task in the tutorial or CLI surface; using it will error. UNVERIFIED in the strict sense (absence from docs), but every official coverage instruction uses the `test --coverage` form. Source: https://hardhat.org/docs/tutorial/coverage.md

## 7. Ethers v6 (frontend + scripts)

- `ethers` current stable **6.17.0**. `BrowserProvider` wraps EIP-1193 (`window.ethereum`): `provider = new ethers.BrowserProvider(window.ethereum)`; `getSigner()` is ASYNC (`signer = await provider.getSigner()`; also `getSigner(indexOrAddress)`), and triggers `eth_requestAccounts` on first call. `JsonRpcProvider` for read-only RPC. `getDefaultProvider("sepolia")` works without keys (community keys, read-only, rate-limited — demo only). Sources: https://registry.npmjs.org/ethers/latest , https://docs.ethers.org/v6/getting-started/ , https://docs.ethers.org/v6/api/providers/ , https://docs.ethers.org/v6/api/providers/jsonrpc/
- Read vs write: `new Contract(addr, abi, provider)` = read-only (view/pure); `new Contract(addr, abi, signer)` = state-changing; `tx = await contract.fn(...); receipt = await tx.wait();`. Human-readable ABI fragments accepted (`"function transfer(address to, uint amount)"`). Sources: https://docs.ethers.org/v6/getting-started/ , https://docs.ethers.org/v6/api/contract/
- `queryFilter`: `contract.queryFilter(filter, fromBlock?, toBlock?)` → `EventLog[] | Log[]`; `contract.filters.Transfer` / `contract.filters.Transfer(null, addr)` build filters; negative fromBlock counts back from head (e.g. `-100`). Decode receipt events via `contract.interface.parseLog(log)`. Chunk wide ranges (see §9). Sources: https://docs.ethers.org/v6/api/contract/ , https://docs.ethers.org/v6/getting-started/ (historic-events section)
- Hashing: `keccak256(data)` takes BytesLike (NOT a plain string — `keccak256("Hello")` throws); canonical role-hash form `keccak256(toUtf8Bytes("MINTER_ROLE"))`, equivalently `id("MINTER_ROLE")`. Sources: https://docs.ethers.org/v6/api/crypto/ , https://docs.ethers.org/v6/api/hashing/
- chainId: `(await provider.getNetwork()).chainId` returns **bigint** (`11155111n`); `signer.getChainId()` does NOT exist in v6. Compare as `chainId !== 11155111n` or `Number(chainId)`. Sources: https://docs.ethers.org/v6/api/providers/ , https://github.com/ethers-io/ethers.js/discussions/4621 , https://github.com/ethers-io/ethers.js/discussions/4622

## 8. Vite + React + ethers

- Scaffold: `npm create vite@latest` (Node ≥20.19+/22.12+; Vite 8 lineage current in Dec 2026) or manual `npm install -D vite @vitejs/plugin-react`. Minimal config:
```js
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({ plugins: [react()] });
```
ESM config needs `"type": "module"` (or `.mjs`/`.mts`). `vite.config.ts` + `defineConfig` gives types; `loadEnv(mode, cwd, "")` only needed if the *config itself* consumes env. Sources: https://vite.dev/guide/ , https://vite.dev/config/ , https://www.npmjs.com/package/@vitejs/plugin-react (6.3.1, Vite ^8 peer)
- Env: only `VITE_`-prefixed vars are exposed to client code via `import.meta.env.VITE_X` (strings, statically replaced at build; `.env`, `.env.local`, `.env.[mode]` loading; existing process env wins). NEVER put private keys in `VITE_*` — they ship in the bundle. Type them via `vite-env.d.ts` `ImportMetaEnv` augmentation. Sources: https://vite.dev/guide/env-and-mode.html , https://vite.dev/config/
- Gotchas: (a) ethers v6 is ESM-native with no `Buffer` dependency — no Node-polyfill plugin needed (v5-era `buffer`/`process` shims are obsolete); (b) `window.ethereum` may be absent (no wallet) — guard and fall back to read-only `JsonRpcProvider`, and handle user rejection of `eth_requestAccounts`; (c) file must export only components for Fast Refresh; (d) `import.meta.env.DEV/PROD/MODE` for chain/address switching; (e) React 19 + plugin-react 6.x requires Vite 8 — pin all three together, do not mix plugin-react 6 with Vite 7 (ERESOLVE). Sources: https://vite.dev/guide/env-and-mode.html , https://docs.ethers.org/v6/getting-started/ , https://www.npmjs.com/package/@vitejs/plugin-react

## 9. Sepolia facts + `eth_getLogs` limits

- Chain id **11155111**, hex **0xaa36a7**, ETH, EVM L1 testnet; explorer https://sepolia.etherscan.io. Sources: https://chainlist.org/chain/11155111 , https://www.rpc-directory.com/chains/ethereum/sepolia
- Usable public RPCs (Dec 2026 probes; rotate, do not hard-code one): `https://ethereum-sepolia-rpc.publicnode.com` (+ `wss://`), `https://sepolia.gateway.tenderly.com` / `https://gateway.tenderly.co/public/sepolia`, `https://ethereum-sepolia.publicnode.com`, `https://rpc.sepolia.ethpandaops.io` (flaky/429 at times), `https://eth-sepolia.public.blastapi.io`. `https://rpc.sepolia.org` returns HTTP 404 for JSON-RPC — DO NOT USE. Prefer own Alchemy/Infura key for the demo. Sources: https://www.rpc-directory.com/chains/ethereum/sepolia , https://dappatlas.com/rpc/sepolia/
- `eth_getLogs` single-call range caps are per-provider/plan, NOT per-chain. Confirmed numbers: **Alchemy Free 10 blocks** (PAYG: ≤10,000-block range unlimited logs, or wider range if ≤10,000 logs, 150 MB cap); **Infura: 10,000 results + 10 s query cap, no documented block range** (error `-32005 query returned more than 10000 results`); **PublicNode-style caps commonly 10,000–50,000** (`-32701 exceed maximum block range`); **dRPC free ~100-block window** (`ranges over 10000 blocks are not supported on free plan`); Cloudflare-style backends as low as hundreds of blocks. Errors to expect when too wide: `-32005`, `-32602` (message varies: "block range greater than N max", "query returned more than 10000 results", "query timeout exceeded"). Mitigation: start queries at the contract deployment block, page in ≤2,000-block chunks (safe under Alchemy PAYG/Infura/publicnode), halve on error, add `address`+topic filters. Partially UNVERIFIED: exact Sepolia-on-each-plan numbers drift; treat the first error message as authoritative. Sources: https://www.alchemy.com/docs/chains/ethereum/ethereum-api-endpoints/eth-get-logs.md , https://support.alchemy.com/articles/1883074130-why-do-i-see-a-free-tier-error-when-calling-eth-getlogs-with-a-large-block-range , https://boltrpc.io/blog/eth-getlogs-block-range-limit (measured Oct 2026) , https://rpc-getlogs-limits.netlify.app/ , https://nuthatch-indexer.com/docs/errors/exceed-maximum-block-range/

## Build-risk checklist (8 items)

1. **Wrong template (viem instead of ethers).** Accepting `hardhat --init` defaults yields `hardhat-toolbox-viem` + `node:test`; all §3 snippets then fail. Mitigation: choose the Mocha+Ethers template, or `npm i -D @nomicfoundation/hardhat-toolbox-mocha-ethers` + `plugins: [...]`. (https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers.md)
2. **Missing `"type": "module"` / extensionless relative imports.** HHE13 or `Cannot use import statement` / `__dirname is not defined`. Mitigation: `"type":"module"`, `module:"node20"`, `./x.js` extensions, `import.meta.dirname`. (https://hardhat.org/docs/migrate-from-hardhat2/guides/migrate-to-esm.md)
3. **`hre.ethers` / `signer.getChainId()` habits from v5/Hardhat 2.** Both are gone; tests get `undefined is not a function`. Mitigation: `await hre.network.create()` → `ethers`; `(await provider.getNetwork()).chainId` (bigint). (https://hardhat.org/docs/guides/testing/using-ethers, https://github.com/ethers-io/ethers.js/discussions/4621)
4. **Secrets in config or `.env` committed; `vars` no longer exists.** `hardhat vars set` errors in v3 and plaintext `.env` leaks keys. Mitigation: `configVariable()` + `npx hardhat keystore set SEPOLIA_RPC_URL / SEPOLIA_PRIVATE_KEY / ETHERSCAN_API_KEY`; `--dev` keystore only for non-sensitive local values. (https://hardhat.org/docs/guides/configuration-variables)
5. **Verify-profile mismatch.** Default verify profile is `production`; verifying a default-profile build fails bytecode match. Mitigation: `npx hardhat build --build-profile production` before `verify`, or use `ignition deploy --verify`. (https://hardhat.org/docs/plugins/hardhat-verify.md)
6. **Pin drift: solc default EVM is now `prague`, latest solc 0.8.39.** Floating versions changes bytecode mid-seminar and breaks Etherscan matching/artefact reuse. Mitigation: pin `0.8.28` + `evmVersion:"cancun"`, pin `hardhat@3.24.0`, `ethers@6.17.0`, `@openzeppelin/contracts@5.6.1` (or `^5.6.1` locked via lockfile). (https://github.com/argotorg/solidity/blob/develop/Changelog.md, registries above)
7. **`eth_getLogs` too-wide on public RPC.** Full-history single query fails with `-32005`/`-32602`/`-32701` on the seminar network page. Mitigation: query from deployment block, ≤2,000-block pages, `address` filter, own API key; document fallback chunk-halving. (Alchemy/Infura/BoltRPC sources in §9)
8. **Dead `rpc.sepolia.org` + `VITE_` key leak.** Demo breaks if the single hard-coded RPC is dead; private key in `VITE_PRIVATE_KEY` ships to browsers. Mitigation: primary Alchemy/Infura Sepolia URL with publicnode/tenderly fallback in code comments; only contract address + RPC URL in `VITE_*`. (https://www.rpc-directory.com/chains/ethereum/sepolia, https://vite.dev/guide/env-and-mode.html)
