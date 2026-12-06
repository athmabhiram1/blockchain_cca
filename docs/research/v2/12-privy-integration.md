# 12 — Privy Integration Research (Google/Email Login + Embedded Wallets alongside MetaMask)

> Status: research only. Verified against primary sources (docs.privy.io, privy.io/pricing, npm,
> privy-io GitHub-adjacent docs) on 2026-12-06. No product code changed.
> Context: React 19 + Vite 8 + Ethers v6.17 dapp on Ethereum Sepolia (chain 11155111).
> Contract ABI: `frontend/src/lib/complaintAbi.json`. Chain layer: `frontend/src/lib/contract.js`
> (`getReadProvider`, `getSignerInfo`, `ensureSepolia`, `buildTimeline`, `queryChunked`).

---

## 1. Free tier — is $0 genuinely possible?

Verified from [privy.io/pricing](https://www.privy.io/pricing) (page published Dec 2026) and
third-party trackers of the same page (Cavos, Nov 2026):

| Item | Free ("Developer") allowance |
|---|---|
| Price | **$0 / month** |
| MAU | **0–499 MAU** (a monthly active user = any Privy-authenticated user with ≥1 session in 30 days) |
| Signatures | **50,000 signatures / month free** (any `eth_sendTransaction`, `personal_sign`, `eth_signTypedData_v4`, etc. from a Privy embedded wallet; chain-agnostic — testnet signatures count the same, there is no testnet surcharge in the pricing FAQ) |
| Volume | $1M monthly transaction volume |

Overage (only matters past **10,000 MAU or 50,000 signatures** in a month): pay-as-you-go with a
$2,000 base fee + $0.05/MAU + $0.01/signature. Next paid tier (Core) is $299/mo, Scale $499/mo.

**Seminar-demo fit:** a handful of wallets and <100 Sepolia txs uses ~5–20 MAU and ~100–300
signatures — roughly **0.5% of the free signature allowance**. No paid feature (paymaster,
onramp, custom SMTP) is needed for this integration. **$0 is genuinely possible.**
Credit-card requirement at signup could NOT be verified from the pricing page (it only says
"Get started"); marked UNVERIFIED below — but nothing on the free tier itself bills without an
upgrade, and the pricing FAQ says upgrades past MAU limits trigger notices first.

Sources:
- https://www.privy.io/pricing (Developer: "Free… 50K signatures and $1M transaction volume"; overage FAQ)
- https://cavos.xyz/blog/embedded-wallet-cost (Nov 2026 snapshot of the same numbers)

## 2. Sepolia support (`eip155:11155111`)

**Confirmed supported.** Evidence:
- Privy docs list **Ethereum Sepolia, `eip155:11155111`** as a supported chain (treasury/supported-chains table; swap tables list Sepolia 11155111 as a deposit/swap chain).
- The React "Configuring EVM networks" doc uses `defaultChain` / `supportedChains` with chain objects; the EIP-7702 recipe configures `defaultChain: sepolia, supportedChains: [sepolia]` (the `sepolia` object from `viem/chains`).
- Embedded wallets are chain-agnostic EOAs; Sepolia works by passing the Sepolia chain object in code. **No dashboard chain-allowlist step was found for plain EOA usage** — chains are configured in `PrivyProvider` code, not per-chain dashboard approval. (Separate dashboard chain selection exists only for the *gas-sponsorship* feature, §7.)

So: `import { sepolia } from "viem/chains"` → `defaultChain: sepolia, supportedChains: [sepolia]`.
No dashboard chain config needed for the $0 EOA plan (UNVERIFIED edge: none found either way — no doc mentions a required chain toggle for embedded EOAs).

Sources:
- https://docs.privy.io/basics/react/advanced/configuring-evm-networks ("defaultChain… supportedChains… viem/chains")
- https://docs.privy.io/recipes/react/eip-7702 (`defaultChain: sepolia, supportedChains: [sepolia]`)
- https://docs.privy.io/treasury-management/supported-chains-and-assets.md (Sepolia `eip155:11155111` row)

## 3. Login methods — email OTP vs Google

### Email OTP — the zero-config path ✅ (recommended for the demo)
1. Dashboard → your app → **Authentication/Login methods** tab → toggle **Email** on.
2. No OAuth, no external console, no credentials of any kind.
3. Flow (SDK or prebuilt UI): `useLoginWithEmail` → `sendCode({email})` → user receives 6-digit OTP **valid 10 minutes** → `loginWithCode`. Optional dashboard toggles: block `+` aliases, block temporary domains (via `mailchecker`).
4. OTP email sender branding is an Enterprise feature — irrelevant for the demo.

### Google — one toggle, optional custom credentials
Privy supports **"Default vs custom credentials"**:
- **Zero-config:** just toggle **Google** on in the dashboard. Login works immediately through Privy's shared/default OAuth client. No Google Cloud work.
- **Custom (optional, NOT needed for the seminar):** Google Cloud Console → new project → OAuth consent screen (External, app type **Web application**) → create OAuth client ID → paste **Client ID + Client secret** into the Privy dashboard; use Privy's OAuth callback endpoint as the redirect URI. Custom creds go live instantly on save (docs warn to test in a dev app first).
- **"Unverified app" warning:** this is Google-side behavior for *your own* unverified OAuth client (consent screen without completed verification + sensitive scopes): users see "Google hasn't verified this app" (click-through via Advanced) and external apps are capped at ~100 test users. It applies to **custom** credentials you create, not to merely toggling Google on with Privy's defaults. For a classroom demo either path works; email OTP avoids the question entirely.

Sources:
- https://docs.privy.io/basics/get-started/dashboard/configure-login-methods ("Default vs custom credentials… toggle… will use default OAuth"; "Email… one-time password… valid for 10 minutes")
- https://docs.privy.io/authentication/user-authentication/login-methods/email.md
- Google warning background: https://support.google.com/cloud/answer/7454865 (unverified-app screens/user caps)

## 4. React + Vite integration (Ethers v6)

### Package
- **Name: `@privy-io/react-auth`** — verified on npm (`pnpm/npm i @privy-io/react-auth`; usage: `import { PrivyProvider, usePrivy, useWallets } from '@privy-io/react-auth'`). Also needs **`viem`** (for the `sepolia` chain object): this repo does NOT have viem today (only `ethers@6.17.0`, `react@19`, `vite@8` per `frontend/package.json`), so the frontend agent must `npm i @privy-io/react-auth viem`.
- Exact latest version NOT verified (third-party mirrors cite 3.x in 2026, e.g. 3.14.1 Mar 2026 vs 3.38.0 elsewhere — conflicting, likely different release lines). **Install `@latest` and read the changelog.** React 19 peer compatibility likewise UNVERIFIED — confirm `npm i` produces no `EBADPEER`/warnings; Privy's React SDK targets modern React (18+) but React 19 support must be checked at install time.

### PrivyProvider (Vite entry, e.g. `frontend/src/main.jsx`)
```tsx
import { PrivyProvider } from "@privy-io/react-auth";
import { sepolia } from "viem/chains";

<PrivyProvider
  appId={import.meta.env.VITE_PRIVY_APP_ID}
  config={{
    loginMethods: ["email", "google", "wallet"], // wallet = existing injected/MetaMask entry
    embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
    defaultChain: sepolia,
    supportedChains: [sepolia],
  }}
>
  <App />
</PrivyProvider>
```
Notes: `createOnLogin` accepts `'all-users' | 'users-without-wallets' | 'off'`. For this dapp,
`'users-without-wallets'` is the non-breaking choice (MetaMask users keep using their own wallet;
email/Google users auto-get an embedded EOA).

### Ethers v6 signer from a Privy wallet (the sanctioned pattern)
From Privy docs "Interfacing with common libraries → Ethers v6" — **extract the EIP-1193 provider
and wrap with `ethers.BrowserProvider`** (there is no `getEthersSigner` in `@privy-io/react-auth`;
that helper lives only in Privy's wagmi package, which we don't need):

```ts
import { ethers } from "ethers";
import { useWallets } from "@privy-io/react-auth";
import { sepolia } from "viem/chains";

const { wallets } = useWallets();
const embedded = wallets.find((w) => w.walletClientType === "privy");
// (optional) await embedded.switchChain(sepolia.id);
const eip1193 = await embedded.getEthereumProvider();
const provider = new ethers.BrowserProvider(eip1193); // same class contract.js already uses
const signer = await provider.getSigner();
const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, signer); // cf. getWriteContract
```

This mirrors `contract.js#getSignerInfo` exactly (it already does
`new ethers.BrowserProvider(window.ethereum)`), so the write path (`getWriteContract(signer)`,
`parseTxError`, `extractSubmittedId`) is reusable unchanged with a Privy-derived signer.
Reads (`getReadProvider`, `buildTimeline`, `queryChunked`) are untouched — they never needed a wallet.

Sources:
- https://www.npmjs.com/package/@privy-io/react-auth (package name, PrivyProvider basic usage)
- https://docs.privy.io/wallets/using-wallets/ethereum/web3-integrations ("Ethers v6: `wallet.getEthereumProvider()` → `new ethers.BrowserProvider(provider)` → `getSigner()`")
- https://docs.privy.io/wallets/using-wallets/ethereum/ethereum-provider (`getEthereumProvider` EIP-1193)
- https://docs.privy.io/basics/react/advanced/automatic-wallet-creation.md (`createOnLogin` values)
- https://docs.privy.io/guide/react/wallets/external (external connectors coexist)

## 5. Dashboard config

1. **Create app:** https://dashboard.privy.io → new app (Web) → copy the **App ID** (format `cm…`).
   **The App ID is public** — it ships in the client bundle by design (all official samples read it
   from `NEXT_PUBLIC_PRIVY_APP_ID` / `VITE_PRIVY_APP_ID`). Safe in a `VITE_` env var. What must
   NEVER be client-exposed: the **App Secret** (server-side only; this project has no server use for it).
2. **Login methods tab:** enable Email (+ Google if wanted). If `loginMethods` is also set in code,
   keep the two lists consistent.
3. **Allowed origins (critical):** Dashboard → **Configuration → App settings → Domains** ("Allowed origins").
   Add **both**, exact scheme+host+port, no paths:
   - `http://localhost:5173` (localhost is supported **only with the port**; never leave it on a production app id)
   - `https://<your-app>.vercel.app` (add the bare + `www` variants if both serve; each Vercel deployment domain that must auth needs an entry)
   **If missing:** the SDK's auth/wallet calls from that origin are rejected (login fails) — this is the #1 "works locally, broken on Vercel" cause, so the runbook adds the Vercel URL *before* demo day.
4. No Sepolia chain toggle needed for the EOA plan (§2).

Sources:
- https://docs.privy.io/recipes/dashboard/allowed-domains ("Allowed origins… Web & mobile web… protocol required… localhost must specify port… trailing paths not supported"; Domains tab location)
- https://docs.privy.io/basics/get-started/dashboard/configure-login-methods (login toggles; App ID from settings)

## 6. Coexistence with MetaMask (injected)

**Yes — designed to coexist.** `useWallets()` returns **all** connected wallets in one array:
embedded (`wallet.walletClientType === 'privy'`) AND external/injected (`'metamask'`,
WalletConnect, EIP-6963-detected, …). Pattern:

```ts
const embedded = wallets.find((w) => w.walletClientType === "privy");
```

Privy docs explicitly cover "Configuring external connectors" and `connectOrCreateWallet`
(prompt for external *or* login-for-embedded). No architectural conflict: the existing
`window.ethereum` path (`hasInjectedWallet`, `getSignerInfo`, `ensureSepolia`) keeps working
as-is; Privy is an *additional* signer source. Community PoC notes (non-official, treat as tips):
don't assume `wallets[0]` is the intended wallet — always filter; re-fetch the EIP-1193 provider
after `switchChain`; external signing UI stays the wallet's own (MetaMask prompts), Privy's
transaction modals apply to embedded wallets only.

Sources:
- https://docs.privy.io/wallets/wallets/get-a-wallet/get-connected-wallet (`useWallets`, `ready` flag)
- https://docs.privy.io/recipes/react/configuring-external-connectors
- Community corroboration (filter-by-`walletClientType` pattern): cryptoskills Privy skill; github.com/myrnf/shieldtx-privy-poc (EIP-6963/Rabby notes)

## 7. Smart wallets vs EOA — recommendation: **EOA (default), $0**

- **Default embedded wallets are EOAs** (one EOA per user; keys sharded/MPC + TEE infra). Confirmed by Privy-vs-Crossmint comparisons and Privy's own account-abstraction recipe ("Privy's embedded wallets… are EOAs" — EOAs including MetaMask; smart wallets are *contract accounts* built on top).
- Consequence: each embedded EOA **needs its own Sepolia ETH** for gas. Fund 2–4 demo addresses from a Sepolia faucet once — done.
- **Smart wallets (ERC-4337 / EIP-7702 path)** add: enable in dashboard, register a **paymaster URL**, and (new native gas sponsorship) turn on **Fee sponsorship → Sponsor gas fees**, select chains, fund **gas credits** (prepaid; mainnet sponsorship needs a saved payment method; requests need TEE execution + `sponsor: true`). That is extra dashboard setup, extra billing surface, and extra code (smart-wallet client config) — all unnecessary for <100 demo txs where faucet ETH is free.
- **Recommendation for this seminar: stay on default EOAs.** Revisit smart wallets/paymaster only if the examiners demand "gasless" UX.

Sources:
- https://www.crossmint.com/learn/privy-vs-crossmint ("Privy's default embedded wallet is an EOA… ERC-4337 smart wallets… controlled by a Privy embedded signer")
- https://docs.privy.io/wallets/using-wallets/evm-smart-wallets/overview ("registering a paymaster URL in the Privy Dashboard")
- https://docs.privy.io/wallets/gas-and-asset-management/gas/setup + https://www.privy.io/blog/introducing-privy-native-gas-sponsorship (Fee-sponsorship toggle, credits, `sponsor: true`)

## 8. Gotchas

1. **Wallet exists only AFTER first login.** `createOnLogin` runs post-auth; never read the address in the login callback — wait for `useWallets()` with `ready === true`. Gate all wallet UI on `ready`.
2. **Session persistence:** Privy persists the session (refresh tokens rotate, ~30-day scale lifetimes on adjacent flows); returning users land already `authenticated`. Always expose **Logout** (`usePrivy().logout`) in the UI — `logout` clears the Privy session; it does NOT disconnect the user's MetaMask extension (separate). For the demo's account switcher: Privy logout/login for embedded side, MetaMask's own account picker for injected side.
3. **Two-account UI:** one user can hold MetaMask-addr AND embedded-addr simultaneously. The app must let the user pick the *active signing address* (radio/selector filtering `wallets` by `walletClientType`), and pass only that wallet's signer into `getWriteContract`. Display `shortAddr()` for both.
4. **`ensureSepolia` stays MetaMask-only** — it calls `window.ethereum.request(wallet_switchEthereumChain)`. Never call it with a Privy EIP-1193 provider; for the embedded wallet use `wallet.switchChain(sepolia.id)` (chain is already Sepolia via `defaultChain`, so this is a safety net, not a requirement).
5. **Mobile:** Google OAuth inside in-app browsers (Instagram/Farcet-style IABs) is restricted by Google — demo on a real mobile browser, not an embedded webview. Email OTP has no such issue.
6. **Sepolia specifics:** no Privy-side Sepolia issues found. Operational needs: faucet ETH per embedded address; the existing `queryChunked`/`buildTimeline` read path already tolerates public RPCs, unchanged.
7. **Don't regress reads:** `getReadProvider`/`getReadContract`/`buildTimeline` never touch Privy — leave them alone.

---

## (a) Step-by-step runbook for the frontend agent

**Dashboard clicks (5 min, $0):**
1. https://dashboard.privy.io → create app (Web) → copy **App ID**.
2. Login methods tab → enable **Email** (and **Google** if the demo wants it — default credentials, no Cloud Console).
3. Configuration → App settings → Domains → Allowed origins → add `http://localhost:5173` now; add `https://<app>.vercel.app` at deploy time. No chain toggles needed.

**Code changes (all in `frontend/`):**
4. `npm i @privy-io/react-auth viem` (verify no React-19 peer errors; pin working versions).
5. `.env` (+ `.env.example`, Vercel env): add `VITE_PRIVY_APP_ID=<cm…>` (public, safe).
6. `src/main.jsx`: wrap `<App/>` in `<PrivyProvider appId={import.meta.env.VITE_PRIVY_APP_ID} config={{ loginMethods: ["email","google","wallet"], embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } }, defaultChain: sepolia, supportedChains: [sepolia] }}>`.
7. NEW `src/lib/privySigner.js`: `getPrivyEthersSigner(embeddedWallet)` → `switchChain(sepolia.id)` (best-effort) → `getEthereumProvider()` → `new ethers.BrowserProvider(eip1193)` → `getSigner()` → return `{ provider, signer, address, chainId }` (shape mirrors `getSignerInfo()`).
8. Wallet UI component: `usePrivy()` (`login/logout/authenticated/ready`) + `useWallets()` (`ready`); list wallets filtered by `walletClientType`, active-account selector; "Continue with Email/Google" button calls `login()`; show embedded address + faucet hint.
9. Write-path wiring: if active account is embedded → signer from step 7; else → existing `getSignerInfo()`; both feed unchanged `getWriteContract(signer)`, `parseTxError`, `extractSubmittedId`. `ensureSepolia()` only on the MetaMask branch.
10. Leave untouched: `getReadProvider`, `getReadContract`, `queryChunked`, `buildTimeline`, ABI file.
11. QA matrix: MetaMask-only (old path) · email-login → submit complaint → staff update · Google-login → appeal · logout/login switching · `localhost:5173` vs Vercel URL (allowed-origins present in both).

## (b) Cost table — proof of $0

| Meter | Free allowance | Demo usage (est.) | Headroom | Cost |
|---|---|---|---|---|
| MAU | 500 | ~5–20 (presenters + examiners) | >95% spare | $0 |
| Signatures | 50,000/mo | ~100–300 (`submitComplaint`, `updateStatus`, `addRemark`, …) | >99% spare | $0 |
| Tx volume | $1M/mo | $0 (Sepolia ETH valueless) | 100% | $0 |
| Email OTP sends | included in login methods | dozens | — | $0 |
| Google login (default creds) | included | dozens | — | $0 |
| Sepolia ETH | faucet-free | 2–4 addresses × ~0.05 ETH | — | $0 |
| Paymaster / sponsorship | not used | 0 | — | $0 |
| **Total** | | | | **$0** |

No upgrade trigger is reachable: overage billing only starts past 10,000 MAU / 50,000 signatures.

## Open questions (UNVERIFIED — could not confirm from primary sources)

1. Whether dashboard signup itself requires a credit card (pricing page is silent; likely not for free tier).
2. Exact latest `@privy-io/react-auth` version and its React 19 peer range (third-party mirrors conflict: 3.14.1 vs 3.38.x; resolve with `npm view` + changelog at implementation).
3. Whether Privy's *default* Google OAuth client imposes any per-app user cap or branding a seminar audience would notice (docs only specify the toggle works; test during build).
4. Exact UX/error string when an origin is missing from Allowed origins (expect auth failure; capture the real message during QA).
5. Whether ERC-4337 smart-wallet *deployment* on Sepolia costs the user gas or is sponsored, and whether native gas sponsorship supports Sepolia testnet chains (irrelevant if EOA recommendation is followed).
6. Privy session `ready`/persistence edge cases under this app's React 19 + Vite 8 combo (verify `ready` gating in QA).
