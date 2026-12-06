# Frontend Research — React + Vite + Ethers v6 + MetaMask (Sepolia 11155111 / localhost 31337)

> Scope: Submit / Track-by-ID / Staff-dashboard. Only `bytes32` hash + status on-chain; text in same-browser `localStorage`. Demo-robust.
> Convention: a source URL is attached to each claim. `UNVERIFIED` = could not confirm in official docs; do not rely on it without a live test.

---

## 1. Provider / signer (ethers v6) — exact pattern

**Core rule (official getting-started):** `Provider` = read-only; `Signer` = write. MetaMask injects `window.ethereum` (EIP-1193); wrap it in `ethers.BrowserProvider`. `getSigner()` is **`async` in v6** (was sync in v5) — must `await` it.

Sources:
- https://docs.ethers.org/v6/getting-started/ (BrowserProvider + `signer = await provider.getSigner()`, read contract with provider / write with signer, `tx = await signer.sendTransaction(...); receipt = await tx.wait()`)
- https://docs.ethers.org/v6/api/providers/ (Provider vs Signer separation)
- Context7 `ethers-io/ethers.js` getting-started snippet confirms `await provider.getSigner()` with read-only `ethers.getDefaultProvider()` fallback.

```tsx
// src/lib/eth.ts — copy-pasteable
import { ethers } from "ethers";
import type { ComplaintRegistry } from "./types"; // your typechain / hand ABI type
import { CONTRACT_ABI } from "./abi";
import { CONTRACT_ADDRESS, CHAIN } from "./config";

export function hasInjectedWallet(): boolean {
  return typeof window !== "undefined" && !!(window as any).ethereum;
}

// Read-only provider: works with NO wallet (see §3)
export function getReadProvider(): ethers.Provider {
  if (hasInjectedWallet()) return new ethers.BrowserProvider((window as any).ethereum);
  if (CHAIN.rpcUrl) return new ethers.JsonRpcProvider(CHAIN.rpcUrl);
  return ethers.getDefaultProvider("sepolia"); // rate-limited community keys; last resort
}

// Write signer: requires MetaMask; throws a friendly Error if missing
export async function getSigner(): Promise<{ provider: ethers.BrowserProvider; signer: ethers.Signer; address: string }> {
  if (!hasInjectedWallet()) throw new Error("MetaMask not installed.");
  const provider = new ethers.BrowserProvider((window as any).ethereum);
  // Optional but recommended for demo: prompt account access explicitly
  await provider.send("eth_requestAccounts", []); // EIP-1193 via ethers; Source: https://docs.ethers.org/v6/api/providers/jsonrpc/
  const signer = await provider.getSigner(); // NOTE: async in v6 — Source: https://docs.ethers.org/v6/getting-started/
  return { provider, signer, address: await signer.getAddress() };
}

// Read contract (no gas, no popup)
export function getReadContract(runner: ethers.Provider | ethers.Signer) {
  if (!CONTRACT_ADDRESS) throw new Error("Contract address not configured (see §8).");
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, runner) as unknown as ComplaintRegistry;
}

// Submit flow with receipt + event parsing
export async function submitComplaint(text: string) {
  const { signer } = await getSigner();
  const contract = getReadContract(signer); // Contract connected to Signer => write enabled
  // Hash must match the contract: keccak256(bytes(text)) if contract does keccak256(bytes(_text))
  // If contract uses abi.encodePacked, use ethers.solidityPackedKeccak256. VERIFY against your .sol.
  const hash = ethers.keccak256(ethers.toUtf8Bytes(text)); // Source: https://docs.ethers.org/v6/api/hashing/
  const tx = await contract.submitComplaint(hash);          // Source pattern: https://docs.ethers.org/v6/getting-started/ (contract.transfer + tx.wait)
  const receipt = await tx.wait(1);                          // wait(confirmations?, timeout?) — Source: Context7 ethers docs (ContractTransactionResponse.wait)
  if (!receipt || receipt.status !== 1n && receipt.status !== 1) throw new Error("Transaction reverted (receipt.status !== 1).");
  // Preferred v6 API: receipt.getEvent('ComplaintSubmitted')
  const ev = (receipt as any).getEvent?.("ComplaintSubmitted");
  const complaintId = ev?.args?.[0] ?? ev?.args?.complaintId;
  return { txHash: receipt.hash, complaintId, receipt };
}
```

Notes:
- `tx.wait(1)` returns `ContractTransactionReceipt` with `.status` (1 = success, 0 = revert), `.hash`, `.blockNumber`, `.logs`. Source: Context7 `ContractTransactionResponse.wait` / `getEvent` docs.
- Decode raw logs manually if needed: `contract.interface.parseLog(log)`. Source: https://docs.ethers.org/v6/api/abi/ (parseLog).
- `provider.send("eth_requestAccounts", [])` forwards to `window.ethereum.request`. Source: https://docs.ethers.org/v6/api/providers/jsonrpc/ (`JsonRpcApiProvider.send`).

---

## 2. Chain handling — detect, switch, add, listen

Sources:
- Chain ID + hex: Sepolia = decimal `11155111` = hex `0xaa36a7`. Source: https://docs.metamask.io/metamask-connect/evm/guides/manage-networks/ and https://eips.ethereum.org/EIPS/eip-1193 (`chainChanged` emits hex per `eth_chainId` / EIP-695).
- Switch/add method names + error `4902` (chain not added) pattern: MetaMask "Manage Networks" guide + community code using `wallet_switchEthereumChain` → fallback `wallet_addEthereumChain`. Source: https://docs.metamask.io/metamask-connect/evm/guides/manage-networks/
- `wallet_switchEthereumChain` reference (params `[{ chainId }]`): https://docs.metamask.com/metamask-connect/evm/reference/json-rpc-api/wallet_switchEthereumChain/ (redirect from docs.metamask.io; `webfetch` 301-confirmed 2026-12-06).
- Error `4001` = user rejected request; `4100/4200/4900/4901` semantics: https://eips.ethereum.org/EIPS/eip-1193 (Provider Errors table).
- Events `chainChanged(string chainId)`, `accountsChanged(string[])`, `connect/disconnect`, with `on`/`removeListener`: https://eips.ethereum.org/EIPS/eip-1193 and https://docs.metamask.io/metamask-connect/evm/reference/provider-api/ ( UNVERIFIED exact new URL path — MetaMask moved docs to docs.metamask.com; use EIP-1193 as canonical).

### 2a. Get current chain

```ts
export async function getChainIdDecimal(): Promise<bigint | null> {
  try {
    if (hasInjectedWallet()) {
      const hex: string = await (window as any).ethereum.request({ method: "eth_chainId" });
      return BigInt(parseInt(hex, 16)); // e.g. "0xaa36a7" -> 11155111n
    }
    const p = getReadProvider();
    const net = await p.getNetwork();
    return net.chainId; // bigint — Source: https://docs.ethers.org/v6/api/providers/
  } catch { return null; }
}
```

### 2b. Exact Sepolia params object (EIP-3085 shape)

```ts
export const SEPOLIA = {
  chainId: "0xaa36a7", // 11155111 — Source: MetaMask chain table https://docs.metamask.io/wallet/how-to/connect/detect-network (0xaa36a7 = Sepolia)
  chainName: "Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://rpc.sepolia.org"], // replace with your Alchemy/Infura keyed URL in prod; see §3
  blockExplorerUrls: ["https://sepolia.etherscan.io"],
};
```

### 2c. Switch with add-fallback + 4001 handling

```ts
export async function ensureSepolia(): Promise<"ok" | "rejected" | "failed"> {
  const eth = (window as any).ethereum;
  if (!eth) throw new Error("No wallet.");
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: SEPOLIA.chainId }] });
    return "ok";
  } catch (err: any) {
    if (err?.code === 4902) { // chain not in wallet — Source: Manage Networks guide pattern
      try {
        await eth.request({ method: "wallet_addEthereumChain", params: [SEPOLIA] });
        return "ok";
      } catch (addErr: any) {
        if (addErr?.code === 4001) return "rejected"; // user rejected — Source: EIP-1193 §Provider Errors
        return "failed";
      }
    }
    if (err?.code === 4001) return "rejected";
    throw err;
  }
}
// Localhost variant: { chainId: "0x7a69" (31337), chainName: "Localhost 8545",
//   nativeCurrency: { name:"Ether", symbol:"ETH", decimals:18 }, rpcUrls: ["http://127.0.0.1:8545"] }
// Source for 31337: https://hardhat.org/hardhat-network and https://hardhat.org/docs/reference/cheatcodes/environment/chain-id
```

### 2d. Listeners + React cleanup (mandatory — MetaMask docs recommend re-init on change)

```tsx
useEffect(() => {
  const eth = (window as any).ethereum;
  if (!eth?.on) return;
  const onChain = (hexId: string) => { void refreshNetwork(BigInt(parseInt(hexId, 16))); };
  const onAccts = (accts: string[]) => { setAccount(accts[0] ?? null); void refreshStaff(); };
  eth.on("chainChanged", onChain);       // Source: https://eips.ethereum.org/EIPS/eip-1193
  eth.on("accountsChanged", onAccts);
  return () => { eth.removeListener?.("chainChanged", onChain); eth.removeListener?.("accountsChanged", onAccts); };
}, []);
```

> Many dapps `window.location.reload()` inside `chainChanged`; for a demo prefer soft re-init (re-create provider/contract, re-check `isStaff`) to avoid losing form state. Reload pattern is community convention — `UNVERIFIED` as official requirement.

---

## 3. Read-only without MetaMask

**Pattern:** never touch `window.ethereum` without a guard; reads go through `JsonRpcProvider` (your key) or `getDefaultProvider` (last resort).

Sources:
- Guard + `ethers.getDefaultProvider()` fallback snippet: https://docs.ethers.org/v6/getting-started/ ("MetaMask not installed; using read-only defaults").
- `JsonRpcProvider(url)` for custom backend: https://docs.ethers.org/v6/getting-started/ ("Custom RPC Backend") and https://docs.ethers.org/v6/api/providers/jsonrpc/.
- `getDefaultProvider()` is backed by community services, read-only, rate-limited: https://docs.ethers.org/v6/getting-started/.

```ts
const RPC = import.meta.env.VITE_SEPOLIA_RPC as string | undefined; // e.g. https://sepolia.infura.io/v3/KEY
export function readProvider(): ethers.Provider {
  if (RPC) return new ethers.JsonRpcProvider(RPC, 11155111, { staticNetwork: true } as any);
  // staticNetwork note: only when URL fixes the network — Source: https://docs.ethers.org/v6/api/providers/jsonrpc/ (JsonRpcApiProviderOptions)
  return ethers.getDefaultProvider("sepolia");
}
```

**Which public Sepolia RPC is most reliable?**
- Keyed Alchemy/Infura endpoints (your own key) are the reliable choice for a demo; public endpoints (`https://rpc.sepolia.org`, `https://ethereum-sepolia-rpc.publicnode.com`, `https://rpc.sepolia.ethpandaops.io`) are community-run and rate-limit/fail. `UNVERIFIED` as a ranked claim — no official "most reliable public RPC" ranking exists. Practical sources: https://onfinality.io/en/rpc-assistant/sepolia-testnet, https://chainstack.com/compare/. **Demo rule:** ship `VITE_SEPOLIA_RPC` with your own Infura/Alchemy key; keep public URL only as fallback and surface a "read-only degraded" badge when on fallback.
- Crash guard: `typeof window === "undefined"` + `window.ethereum == null` checks (Vite SSR/prerender safety), wrap all `request()` calls in try/catch; renders must work in "no wallet" mode (Track view stays fully usable). Source for availability-check philosophy: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API (same defensive pattern applies).

---

## 4. Event querying (`queryFilter` / `eth_getLogs`)

**API:** `contract.queryFilter(filter, fromBlock, toBlock)`. Source: https://docs.ethers.org/v6/getting-started/ ("Query Historic Events") — with explicit warning: *"When querying within a large range of blocks, some backends may be prohibitively slow, may return an error or may truncate the results without any indication."*

```ts
// Targeted: one complaint's history (cheap — filter by indexed id)
const filterSubmitted = contract.filters.ComplaintSubmitted(complaintId);
const submitted = await contract.queryFilter(filterSubmitted, deployBlock, "latest");
const filterUpdated = contract.filters.StatusUpdated(complaintId);
const updated = await contract.queryFilter(filterUpdated, deployBlock, "latest");
// Dashboard: all submissions since deployBlock, paged (see chunking below)
const allSubmitted = await queryInChunks(contract, contract.filters.ComplaintSubmitted(), deployBlock, "latest");
```

**Realistic `eth_getLogs` limits (cite these on slides):**

| Backend | Limit | Source |
|---|---|---|
| Alchemy Free | ~10 blocks per `eth_getLogs` request; wider ranges rejected; all responses capped 150 MB; Pay-as-you-go "All Other Chains" (incl. Sepolia-class) 10,000 blocks | https://www.alchemy.com/docs/reference/eth-getlogs (table: Free=10, PAYG=10,000, Enterprise=10,000) |
| Infura | max 5,000 filter params, max 10,000 results/query, max 10 s query duration; error `-32005` (limit exceeded) | https://docs.infura.io/reference/ethereum/json-rpc-methods/eth_getlogs (constraints list; exact URL path `UNVERIFIED` — Infura moved docs to llms index; content confirmed via websearch excerpts + mirrors https://boltrpc.io/blog/eth-getlogs-block-range-limit, https://sqd.dev/learn/eth-getlogs-limits/) |
| Ethers default | `queryFilter(filter, -100)` = last 100 blocks shorthand in docs example | https://docs.ethers.org/v6/getting-started/ |

**Chunking (required for Staff dashboard):**

```ts
export async function queryInChunks(filter: any, from: number, to: number | "latest", step = 8000, contract: ethers.Contract) {
  const provider = contract.runner?.provider ?? (contract as any).provider;
  const end: number = to === "latest" ? await provider.getBlockNumber() : to;
  const out: any[] = [];
  for (let s = from; s <= end; s += step + 1) {
    const e = Math.min(s + step, end);
    // Retry/backoff per chunk (see §8); on -32005/limit error, halve step and retry
    out.push(...await withRetry(() => contract.queryFilter(filter, s, e), { retries: 3 }));
  }
  return out;
}
```

**Behavior when `fromBlock` is very old:** slow/timeout, `-32005`/truncation, or silent truncation (ethers warns explicitly). Never `queryFilter(filter)` open-ended on a public endpoint in production. Always bound from `deployBlock` (bake `VITE_DEPLOY_BLOCK` at deploy time) or a stored checkpoint (e.g. last-scanned block in `localStorage`). Source: ethers warning above.

**Fallback if logs fail:** read current state directly — `getComplaint(id)` / `statusOf(id)` (view fn, single `eth_call`, no log scan). Show timeline as "current status only (history unavailable)" + Retry button. This is the demo-safe path for Track view.

---

## 5. Event timeline reconstruction

**Merge + timestamps + reorg handling:**

```ts
export type TimelineItem = { kind: "submitted" | "status"; blockNumber: number; logIndex: number; txHash: string; status?: number; at: Date | null; removed: boolean };

export async function buildTimeline(contract: ethers.Contract, id: bigint, deployBlock: number) {
  const provider = (contract.runner as ethers.Provider)!;
  const [sub, upd] = await Promise.all([
    contract.queryFilter(contract.filters.ComplaintSubmitted(id), deployBlock),
    contract.queryFilter(contract.filters.StatusUpdated(id), deployBlock),
  ]);
  const items: TimelineItem[] = [
    ...sub.map((l: any) => ({ kind: "submitted" as const, blockNumber: l.blockNumber, logIndex: l.index, txHash: l.transactionHash, removed: !!l.removed })),
    ...upd.map((l: any) => ({ kind: "status" as const, blockNumber: l.blockNumber, logIndex: l.index, txHash: l.transactionHash, status: Number(l.args.status ?? l.args[1]), removed: !!l.removed })),
  ].filter(i => !i.removed) // drop reorged logs — ethers exposes `removed` on EventLog; Source: https://docs.ethers.org/v6/getting-started/ (EventLog shape shows `removed: false`)
   .sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);

  // Timestamps need one extra RPC each (eth_getLogs does NOT return timestamps)
  const uniqBlocks = [...new Set(items.map(i => i.blockNumber))];
  const stamps = new Map<number, Date>();
  await Promise.all(uniqBlocks.map(async b => {
    const blk = await provider.getBlock(b); // Source: https://docs.ethers.org/v6/api/providers/ (getBlock().timestamp, seconds since epoch)
    if (blk) stamps.set(b, new Date(blk.timestamp * 1000));
  }));
  return items.map(i => ({ ...i, at: stamps.get(i.blockNumber) ?? null }));
}
```

Notes:
- `eth_getLogs` has no timestamp field; extra `eth_getBlockByNumber` per block is standard. Rationale source: https://github.com/ethereum/execution-apis/issues/295 (proposal discussion noting indexers need one extra request per block for timestamps).
- **Reorgs/finality for a demo:** Sepolia/Ethereum PoS: `latest` can reorg; `safe`/`finalized` cannot under normal conditions (two epochs ≈ 13 min to finalized — `UNVERIFIED` exact timing, commonly cited; mark as such). Demo policy: `tx.wait(1)` then display "confirming…", treat ≥2 confirmations or `finalized` block tag as final; ignore `removed: true` logs; after `chainChanged`, rebuild timeline. Block-tag semantics source: Alchemy `eth_getLogs` docs (`finalized` = crypto-economically secure, `latest` may be reorged): https://www.alchemy.com/docs/reference/eth-getlogs.

---

## 6. localStorage — quota, private mode, namespacing, hash verify, XSS

Sources:
- Availability/quota pattern (`storageAvailable`, private-mode zero-quota, `QuotaExceededError` vs disabled): https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API
- Extra: Safari private-mode historically throws quota errors — community sources (e.g. https://thecodeforge.io/javascript/localstorage-securityerror, https://stackoverflow.com/questions/16427636/check-if-localstorage-is-available) — `UNVERIFIED` as version-specific claim; code below handles all variants uniformly.

```ts
const NS = "cca:v1:complaint:"; // namespace per app+version; never bare keys like "complaint"
const mem = new Map<string, string>(); // memory fallback (private mode / disabled)

export function storageOK(): boolean {
  try {
    const x = "__cca_test__";
    localStorage.setItem(x, x); localStorage.removeItem(x);
    return true;
  } catch { return false; } // catch SecurityError/NotAllowedError/QuotaExceededError uniformly
}

export function saveText(id: string | bigint, text: string): "local" | "memory" | "failed-too-long?" {
  const v = JSON.stringify({ text, savedAt: new Date().toISOString() });
  try { localStorage.setItem(NS + String(id), v); return "local"; }
  catch { try { mem.set(NS + String(id), v); return "memory"; } catch { return "failed-too-long?"; } }
}

export async function loadVerifiedText(contract: ethers.Contract, id: bigint): Promise<{ text: string | null; verified: boolean; where: string }> {
  const raw = (() => { try { return localStorage.getItem(NS + String(id)); } catch { return mem.get(NS + String(id)) ?? null; } })();
  if (!raw) return { text: null, verified: false, where: "missing" };
  const { text } = JSON.parse(raw);
  const onchain: string = await contract.hashOf(id); // or complaint.hash — match your ABI
  const ok = ethers.keccak256(ethers.toUtf8Bytes(text)) === onchain.toLowerCase?.() || ethers.keccak256(ethers.toUtf8Bytes(text)) === onchain;
  // If contract hashes abi.encodePacked: use ethers.solidityPackedKeccak256(["string"], [text]) — MUST match .sol. Source: https://docs.ethers.org/v6/api/hashing/
  return { text: ok ? text : null, verified: ok, where: ok ? "localStorage" : "mismatch" };
}
```

- **Quota:** ~5–10 MB per origin (browser-dependent; `UNVERIFIED` exact number — varies; MDN notes `QuotaExceededError` when full). Wrap every `setItem` in try/catch; on failure show "browser storage full/private-mode — this device won't remember the text" and keep the on-chain hash as source of truth.
- **Security caveat:** `localStorage` is readable by **any same-origin JS** → XSS = full read. Never store keys/secrets; complaint text is low-sensitivity but still render with `textContent`/React escaping (never `dangerouslySetInnerHTML`), serve a CSP, and warn users the text lives only in *this* browser. Source for API-misuse/XSS-adjacent guidance: MDN "use setItem/getItem, not property access … security vulnerabilities like prototype pollution" — https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API.

---

## 7. UX for web3

| State | Pattern |
|---|---|
| Wrong network | Banner: "You're on chain X — switch to Sepolia" + `Switch` button calling `ensureSepolia()` (§2c). Gate writes until `chainId === 11155111n` (or 31337n localhost). Source: MetaMask Manage Networks guide. |
| Pending | Disable submit, show spinner + `txHash` + Etherscan link immediately after broadcast (`tx.hash` exists before mining). |
| Confirmed | `receipt.status === 1` → success toast + timeline refresh. Source: ethers Receipt semantics — https://docs.ethers.org/v6/getting-started/. |
| Reverted | `status === 0` or `tx.wait()` throws `CALL_EXCEPTION`: show reason (parse `err.reason`/`err.shortMessage`), keep form text. |
| Rejected (user) | `err.code === 4001` (EIP-1193) or ethers `ACTION_REJECTED`: friendly "You rejected the transaction — nothing was submitted." Source: https://eips.ethereum.org/EIPS/eip-1193. |
| Not staff | `const staff = await contract.isStaff(account)` (view); disable status buttons with tooltip "Staff only"; never rely on hiding alone — contract must also `require(isStaff)`. |
| Etherscan links | `https://sepolia.etherscan.io/tx/${hash}` and `/address/${contract}`. For localhost show block number instead (no explorer). |
| Double-submit | `const [busy, setBusy] = useState(false)`; `if (busy) return; setBusy(true); try {…} finally { setBusy(false); }` + `disabled={busy}` + idempotency key (disable until receipt). |
| Errors | Map codes: 4001 → "rejected", 4902 → "chain not added", `-32005` → "logs overloaded, retry narrowed range", `CALL_EXCEPTION` → revert reason. |

```tsx
const short = (h: string) => `${h.slice(0, 6)}…${h.slice(-4)}`;
<a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">View on Etherscan ↗ ({short(txHash)})</a>
```

---

## 8. Robustness for a live demo

```ts
// Config gate — fail loud, not blank
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS as string | undefined;
export function ConfigGate({ children }: { children: React.ReactNode }) {
  if (!CONTRACT_ADDRESS || !/^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS))
    return <div className="err">⚠️ Contract address not configured. Set <code>VITE_CONTRACT_ADDRESS</code> and redeploy. Reads disabled.</div>;
  return <>{children}</>;
}

// Retry with backoff + timeout (RPC flakiness)
export async function withRetry<T>(fn: () => Promise<T>, { retries = 3, baseMs = 600, timeoutMs = 20_000 } = {}): Promise<T> {
  let last: any;
  for (let i = 0; i <= retries; i++) {
    try { return await withTimeout(fn(), timeoutMs); } catch (e) { last = e; await new Promise(r => setTimeout(r, baseMs * 2 ** i)); }
  }
  throw last;
}
function withTimeout<T>(p: Promise<T>, ms: number) {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`RPC timeout after ${ms}ms`)), ms))]);
}
```

- **Caching:** cache `deployBlock`, ABI, staff list, and last-good timeline in memory + `localStorage` (`cca:v1:cache:timeline:<id>`); render cached data instantly with a **"stale · updated Xm ago · Retry"** badge while revalidating.
- **Stale badge:** every chain-read component shows `blockNumber` + age; if refresh fails, keep old data + amber badge (never blank screen).
- **Unconfigured contract:** full-screen config error (above), never a silent spinner.
- **Timeouts:** wrap every RPC in `withTimeout` (default 20 s); public RPCs hang rather than error.

---

## 9. Testing without a real wallet

**A. Mock EIP-1193 provider (unit/smoke test, no extension):**

```ts
// test/mockProvider.ts — minimal EIP-1193 shape (request/on/removeListener). Source shape: https://eips.ethereum.org/EIPS/eip-1193
export function mockEIP1193({ chainId = "0xaa36a7", accounts = ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"] } = {}) {
  const listeners = new Map<string, Function[]>();
  return {
    request: async ({ method }: { method: string }) => {
      if (method === "eth_chainId") return chainId;
      if (method === "eth_accounts" || method === "eth_requestAccounts") return accounts;
      throw { code: 4200, message: `mock: unsupported ${method}` }; // 4200 = Unsupported Method — Source: EIP-1193
    },
    on: (ev: string, fn: Function) => { listeners.set(ev, [...(listeners.get(ev) ?? []), fn]); },
    removeListener: (ev: string, fn: Function) => { listeners.set(ev, (listeners.get(ev) ?? []).filter(f => f !== fn)); },
    _emit: (ev: string, arg: any) => listeners.get(ev)?.forEach(f => (f as any)(arg)),
  };
}
// In test: (window as any).ethereum = mockEIP1193(); then new ethers.BrowserProvider(window.ethereum) works.
```

**B. Hardhat localhost (real chain, fake money):**
1. `npx hardhat node` → chainId `31337`, 20 accounts @ 10,000 ETH, deterministic keys. Sources: https://hardhat.org/hardhat-network, https://hardhat.org/docs/guides/hardhat-node.
2. Deploy: `npx hardhat run scripts/deploy.ts --network localhost`.
3. Frontend: `VITE_CONTRACT_ADDRESS=<deployed> VITE_CHAIN=localhost`; read via `new ethers.JsonRpcProvider("http://127.0.0.1:8545")` — no wallet needed. Source: https://docs.ethers.org/v6/getting-started/ (JsonRpcProvider) + https://hardhat.org/docs/guides/hardhat-node.
4. Writes: MetaMask → add network `{ chainId: "0x7A69", rpcUrls: ["http://127.0.0.1:8545"], chainName: "Localhost" }`, import a Hardhat private key (prints in terminal; **never mainnet key**). Known MetaMask quirk: stale nonce after Hardhat restart → reset account (Settings → Advanced → Clear activity). Community-reported — `UNVERIFIED` as official docs claim.
5. Smoke script (CI-friendly): deploy → submit via JsonRpcSigner (`await provider.getSigner(0)`) → assert `getComplaint` + events. Source for `getSigner(index)` on managed node: https://docs.ethers.org/v6/api/providers/jsonrpc/ (`JsonRpcProvider.getSigner`).

---

## Frontend failure-mode checklist (live-demo resilience)

1. [ ] **No MetaMask** → Track view still works read-only; Submit shows "Install/connect" not a crash (`window.ethereum` guard).
2. [ ] **Wrong chain** → banner + one-click switch/add Sepolia; writes hard-disabled until `chainId` matches; 4902/4001 handled.
3. [ ] **User rejects tx** (4001) → friendly message, form text preserved, no spinner stuck.
4. [ ] **Tx reverts** (status 0) → reason shown, staff-only errors explained, retry path clear.
5. [ ] **RPC hangs** → 20 s timeout + 3× backoff retry on every read/log query; stale-data badge, never blank.
6. [ ] **`eth_getLogs` overload** (−32005 / truncation) → chunked queries from `deployBlock`; fallback to `getComplaint(id)` current-state view.
7. [ ] **Reorg** → ignore `removed: true` logs, re-sort by (block, logIndex), re-fetch after 1–2 confirmations.
8. [ ] **localStorage missing/full** → memory fallback + "this browser won't remember text" notice; hash-verify on every read; XSS-safe rendering.
9. [ ] **Contract unconfigured / redeployed** → `VITE_CONTRACT_ADDRESS` gate + `deployBlock` checkpoint updated; old IDs show "unknown on this deployment".
10. [ ] **Double-click / double-submit** → `busy` flag + disabled buttons; Etherscan link shown from broadcast; account/chain change listeners cleaned up on unmount.

---

## Sources (canonical)

- Ethers v6 getting-started (provider/signer/contract/events): https://docs.ethers.org/v6/getting-started/
- Ethers providers incl. JsonRpc options: https://docs.ethers.org/v6/api/providers/jsonrpc/
- Ethers hashing (`keccak256`, `solidityPackedKeccak256`, `toUtf8Bytes`): https://docs.ethers.org/v6/api/hashing
- EIP-1193 (request/events/errors 4001/4100/4200/4900/4901): https://eips.ethereum.org/EIPS/eip-1193
- MetaMask manage networks (switch/add): https://docs.metamask.io/metamask-connect/evm/guides/manage-networks/
- MetaMask `wallet_switchEthereumChain` ref: https://docs.metamask.com/metamask-connect/evm/reference/json-rpc-api/wallet_switchEthereumChain/
- MetaMask provider API ref: https://docs.metamask.io/metamask-connect/evm/reference/provider-api/
- Alchemy `eth_getLogs` limits: https://www.alchemy.com/docs/reference/eth-getlogs
- Infura `eth_getLogs` constraints: https://docs.infura.io/reference/ethereum/json-rpc-methods/eth_getlogs
- Web Storage (quota/private-mode/namespacing): https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API
- Hardhat node / localhost: https://hardhat.org/docs/guides/hardhat-node and https://hardhat.org/hardhat-network
