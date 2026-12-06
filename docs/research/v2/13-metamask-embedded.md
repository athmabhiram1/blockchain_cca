# MetaMask Embedded Wallets — Google/Email Login Rail (vs Privy) — Research

> Stack: React 19 + Vite 8 + Ethers v6.17, Sepolia 11155111, MetaMask extension via `window.ethereum` + `ethers.BrowserProvider` (see `frontend/src/lib/contract.js`, `docs/research/v2/03-frontend.md`).
> Primary sources only: `docs.metamask.com` Embedded Wallets section + its `llms*.txt` files + `metamask.com/developer/embedded-wallets` pricing. Fetched 2026-12-06. `UNVERIFIED` = not confirmable in those sources; live-test before relying on it.

## 1. What the product is

- **"MetaMask Embedded Wallets" = the ex-Web3Auth wallet infrastructure, now a MetaMask Developer product.** Marketing page: "Embedded Wallets (formally Web3Auth) is a pluggable wallet infrastructure" — https://metamask.com/developer/embedded-wallets. Docs brand it **"Web3Auth by MetaMask, Embedded Wallet SDK"** — `llms-embedded-wallets-sdk-full.txt` / `llms-embedded-wallets-platform-full.txt` (fetched via `https://docs.metamask.io/llms-embedded-wallets-sdk-full.txt` → `docs.metamask.com`).
- **Two SDK families:** (a) **Embedded Wallet SDKs** (Plug-and-Play Modal / React, Vue, JS, mobile, gaming) — key model **SSS key reconstruction**, on Base/Growth/Scale plans; (b) **MPC Core Kit SDK** — **TSS (no key reconstruction)**, Enterprise only. Source: comparison table at top of `llms-embedded-wallets-sdk-full.txt`.
- **Sapphire network** is the threshold key network underneath: you pick `SAPPHIRE_DEVNET` (sandbox) or `SAPPHIRE_MAINNET` (prod). Different node sets per network ⇒ **wallet addresses change if you switch network, client ID, or login connection** (docs "Environment" / "Product" sections, platform llms file).
- **Is old Web3Auth documentation still valid?** Largely yes for code, no as canonical reference. The docs state: *"The SDKs are now branded as Web3Auth by MetaMask, Embedded Wallet SDKs. Package names and APIs remain Web3Auth (for example, Web3Auth React SDK), and code snippets may reference `web3auth` identifiers."* (`llms-embedded-wallets-platform-full.txt`, Authentication intro). So `@web3auth/modal`, `Web3Auth`, `WEB3AUTH_NETWORK`, `auth.web3auth.io` redirect URIs still apply — but treat **`docs.metamask.com/embedded-wallets/` as canonical** and `web3auth.io/docs` as legacy mirror. `UNVERIFIED`: whether legacy URLs redirect permanently or will be shut off (not stated in fetched docs).

## 2. Free tier — can a seminar demo be $0?

| Plan | Price | Included MAW* | Overage | Source |
|---|---|---|---|---|
| Base | **$0** (individuals, personal workspaces) | **1,000 Monthly Active Wallets** | +$0.050/MAW | https://metamask.com/developer/embedded-wallets#pricing |
| Growth | $69/mo | 3,000 | +$0.045/MAW | same |
| Scale | $399/mo | 10,000 | +$0.040/MAW | same |
| Enterprise | custom | volume discounts | — | same |

\*MAW = unique wallet logging in / active session ≥ once in a calendar month.

- **$0 proof:** a seminar demo has tens of logins ≪ 1,000 MAW ⇒ $0 under Base. No per-transaction fee is listed for plain embedded EOA usage; paid gates apply only to whitelabel login UI (Growth+), Wallet Services UI / pregenerated wallets (Scale+, free on `sapphire_devnet`). Source: pricing page + "All features are free on `sapphire_devnet`" notes in platform llms file.
- **Credit card required? `UNVERIFIED`.** Neither the pricing page nor the fetched docs state a card requirement for Base; dashboard signup is at `dashboard.web3auth.io` / `developer.metamask.io`. Confirm at signup; budget one card-holder as backup.

## 3. Login methods — Google / email setup

- **Zero-external-console path (recommended for demo): default connections.** In the MetaMask Developer Dashboard → **Social Connections**, just toggle **Google** and **Email Passwordless** (and SMS OTP). Docs: *"The default connection uses the Google OAuth credentials managed by Embedded Wallets. You don't need a Google Cloud project."* / *"Open your project → Social Connections → Enable Google / Email Passwordless. The SDK reads the connection from the dashboard."* (`llms-embedded-wallets-platform-full.txt`: "Default Google sign-in", "Configure the default connection" for email/SMS). No Auth0/Firebase needed.
- **Email-OTP / login-code is built in:** "Native email and SMS login … one-time passcodes (OTP)/magic links sent to the user's email / phone" (Supported authentication methods). Caveat: **default email/SMS login opens a popup** for address+OTP entry; attaching a custom Auth Connection ID keeps input inside the modal.
- **Custom Google (your own consent screen/brand):** Google Cloud → OAuth app → add `https://auth.web3auth.io/auth` as authorized redirect URI → paste Client ID into Social Connections → call with `AUTH_CONNECTION.GOOGLE` + your Auth Connection ID. Google-via-Auth0/Firebase/Cognito/your-backend (JWT flow) is also documented. **Important:** default vs custom connections are **separate connections ⇒ different wallet addresses for the same person** unless linked with a **group connection**. Decide before onboarding users.
- **Plan gate:** Base includes "Email, SMS, Wallet, and Social Logins" + MFA; **"Third-party Authentication Support" (Auth0/Firebase/custom JWT) starts at Growth**, and whitelabeled login UI at Growth, Wallet Services at Scale (pricing page + gated-features note). So the $0 demo must use **default** social/email/SMS, not custom auth backends.

## 4. Sepolia + Ethers v6 — exact pattern

- **Sepolia supported.** SDK is "blockchain agnostic … Out of the box … robust support for both Solana and Ethereum" with EIP-155/EIP-1193 EVM integration (`llms-embedded-wallets-evm-full.txt` intro). EVM chains are configured in the dashboard (**Chains and Networks**); React SDK: *"Configure EVM chains in the Embedded Wallets dashboard; no in-app chain list is required"* (`llms-embedded-wallets-sdk-full.txt`, React section). Sepolia `chainId: 11155111` appears explicitly in the EIP-712 docs example.
- **Provider object is EIP-1193-compatible ⇒ works with `new ethers.BrowserProvider(...)`.** Official snippet (JS + React + smart-accounts sections):
```js
await web3auth.connect();
const provider = web3auth.connection?.ethereumProvider ?? null;
if (!provider) return;
// ethers v6 (matches this repo's frontend/src/lib/contract.js idiom)
const ethProvider = new ethers.BrowserProvider(provider);
const signer = await ethProvider.getSigner();
const address = await signer.getAddress();
```
Sources: `llms-embedded-wallets-sdk-full.txt` ("Ethereum integration … use the EIP-1193 provider from `connection` with ethers or viem", "Getting the Embedded Wallets provider", smart-accounts Ethers tab). viem alternative: `createWalletClient({ transport: custom(provider) })`.

## 5. Dashboard + allowed origins

- **Where:** app is registered in the **MetaMask Developer / Embedded Wallets dashboard** — `https://developer.metamask.io` (current docs links) with legacy entry `https://dashboard.web3auth.io` still on Get-Started buttons. Client ID: dashboard project ⇒ `clientId` (safe to expose client-side) + `web3AuthNetwork` selection.
- **Origins:** Project Settings → **Allowlist → Add Domain**, full origin incl. protocol (e.g. `http://localhost:3000`, `https://myapp.vercel.app`); wildcards/ports/mobile bundle IDs supported. *"For Sapphire Mainnet projects, at least one domain must be allowlisted before the SDK works in production."*
- **Devnet vs Mainnet localhost rule (demo-critical):** *"Use Sapphire Devnet for local development (`http://localhost`). Sapphire Mainnet does not allow localhost origins."* (React SDK §1 Configuration).
- **What breaks if misconfigured:** unlisted origin/client-ID mismatch ⇒ SDK init/connect fails (no provider returned); wrong network (devnet vs mainnet) ⇒ **different wallet addresses** and localhost refusal on mainnet; switching connections later (default→custom Google) ⇒ address change for same user. Always allowlist both `http://localhost:<vite-port>` and the Vercel URL; strip dev URLs before prod.

## 6. Coexistence with the MetaMask extension

- **Supported and expected.** "External wallets … such as MetaMask and other WalletConnect supported wallets" is a first-class login method; **MetaMask Wallet is enabled by default and cannot be disabled** (dashboard → Social Connections → External Wallets). Web SDK v11 default is **connect-and-sign** (SIWE-style message, one step, sessions persist across reloads); mobile uses MetaMask Connect deep-linking; users can **link multiple external wallets to one embedded account** (multi-wallet linking).
- **No technical conflict** as long as you keep the two providers in separate variables: extension stays `new ethers.BrowserProvider(window.ethereum)` (current `contract.js`), embedded is `new ethers.BrowserProvider(web3auth.connection.ethereumProvider)`. Never overwrite or alias `window.ethereum`. UX decision: offer both buttons ("Continue with MetaMask" vs "Continue with Google/Email") and route the chosen provider into the existing signer→contract flow.

## 7. Custody model (for the security report)

> **Honest one-paragraph version:** MetaMask Embedded Wallets are self-custodial MPC wallets, not hosted wallets. Each private key is split into shares under a 2-of-3 scheme — (1) an authentication share generated by the Sapphire threshold network (5/9 node consensus) from the user's login (Google/email OTP), (2) a device share held on the user's device behind OS security/biometrics, (3) a user-controlled backup/2FA share — so no single party (MetaMask, the login provider, or the app) ever holds the full key. The standard Embedded SDKs use Shamir's Secret Sharing (the key is reconstructed client-side when the threshold of shares is present); the Enterprise-only MPC Core Kit uses threshold signatures (TSS) so the full key is never reconstructed. Recovery works by combining login + another factor (device or backup). Trade-off to state plainly: custody is only as strong as the login account + recovery factors (a compromised Google account + stolen device share can lose funds, and losing all recovery factors loses the wallet), and the design trusts the Sapphire node set's threshold honesty plus the dashboard's client-ID/origin configuration. The platform cites SOC 2 Type II, GDPR/CCPA compliance and ~99.9%+ uptime.

## 8. Honest comparison: MetaMask Embedded vs Privy (for THIS dapp)

| Dimension | MetaMask Embedded Wallets | Privy | Winner for seminar demo |
|---|---|---|---|
| Setup effort (React+Vite) | `npm i @web3auth/modal wagmi@3 @tanstack/react-query` + `Web3AuthProvider` + dashboard toggles; heavier dep tree (wagmi) | Typically one package + provider; widely praised quickstart | **Privy** (lighter, fewer concepts) — margin small if you use default modal |
| Free tier | **Verified: $0, 1,000 MAW**, overage $0.05 | Free tier exists but exact MAU/terms **`UNVERIFIED` in this lane** (parallel Privy lane owns the number) — do not quote here | **MetaMask on verified numbers**; overall tie at demo scale (both $0 for <50 users) |
| Sepolia fit | Chain-agnostic, EIP-1193 provider, dashboard chain config; Sepolia 11155111 documented | First-class EVM/testnet support, `useWallets`→ethers signer path | Tie — both drop into existing `contract.js` via `BrowserProvider` |
| Ethers v6 ergonomics | Documented `new ethers.BrowserProvider(provider)` + `await getSigner()`; but React docs push Wagmi hooks first | `UNVERIFIED` here — expect thin ethers adapter, confirm in Privy lane | **Privy (provisionally)** for a pure-ethers codebase; MM fine in vanilla-JS path |
| Docs quality | Extensive but sprawling/duplicated (Web3Auth↔MetaMask rebrand, v9/v10→v11 migration guide needed); llms.txt files are excellent for agents | Reputation for concise, current React docs | **Privy** on readability; **MetaMask** on agent-readable llms dumps |
| Brand/trust on slides | MetaMask name + "tens of millions of MAU" + enterprise logos; strongest examiner signal | Well-known dev tool, weaker end-user brand | **MetaMask** |
| Demo-day risk | Allowlist/network/connection mistakes change addresses or kill login; default-Google consent screen shows MetaMask/Web3Auth app name, not yours; popup-based OTP can hit blockers; heavier bundle | Fewer dashboard knobs ⇒ fewer misconfigurations (`UNVERIFIED` — confirm); vendor lock-in similar | **Privy** on robustness, **MetaMask** on brand |

## 9. Step-by-step integration runbook (React 19 + Vite 8 + ethers 6.17, Sepolia)

1. **Dashboard:** create project at `developer.metamask.io` (fallback `dashboard.web3auth.io`) → copy **Client ID** → set `web3AuthNetwork`: `SAPPHIRE_DEVNET` for localhost, `SAPPHIRE_MAINNET` for Vercel prod (addresses differ — pick before inviting users).
2. **Logins:** Social Connections → enable **Google** (default) + **Email Passwordless** (+ SMS optional). Stay on defaults (no Google Cloud/Auth0 needed).
3. **Chains:** dashboard Chains and Networks → add/confirm **Ethereum Sepolia (11155111)**.
4. **Origins:** Project Settings → Allowlist → add `http://localhost:5173` (your Vite port) + `https://<app>.vercel.app`. Mainnet + localhost ⇒ refused.
5. **Install:** `npm install --save @web3auth/modal wagmi@3 @tanstack/react-query` (React SDK Installation section).
6. **Wire (devnet example):**
```tsx
// web3authContext.ts
import { WEB3AUTH_NETWORK, type Web3AuthContextConfig } from "@web3auth/modal";
export const cfg: Web3AuthContextConfig = { web3AuthOptions: {
  clientId: import.meta.env.VITE_WEB3AUTH_CLIENT_ID,
  web3AuthNetwork: WEB3AUTH_NETWORK.SAPPHIRE_DEVNET, // MAINNET in prod
}};
// main.tsx: <Web3AuthProvider config={cfg}><QueryClientProvider …><WagmiProvider><App/></WagmiProvider></QueryClientProvider></Web3AuthProvider>
// component: const { connect } = useWeb3AuthConnect(); <button onClick={() => connect()}>Continue with Google / Email</button>
```
7. **Ethers bridge (vanilla path, no wagmi needed):** after `await web3auth.connect()`, `const p = web3auth.connection?.ethereumProvider; const provider = new ethers.BrowserProvider(p); const signer = await provider.getSigner();` then reuse existing `new ethers.Contract(ADDRESS, ABI, signer)` flow from `contract.js`. Keep extension path (`window.ethereum`) as a separate button.
8. **Gate writes on Sepolia** (`chainId === 11155111n`) reusing `ensureSepolia()` from `03-frontend.md`; embedded provider should already be on Sepolia via dashboard config — verify with `eth_chainId` (`0xaa36a7`).
9. **Test matrix:** localhost Google login → address appears → submit complaint → Sepolia tx; fresh Vercel URL; popup-blocker on; wrong-network banner; account/chain change listeners (`03-frontend.md` §2d).
10. **Pre-demo:** freeze network (devnet vs mainnet), connections (default vs custom), and client ID — any change = new addresses. Screenshot the consent screen (shows MetaMask/Web3Auth app on default Google) so examiners aren't surprised.

## 10. $0 cost proof (demo scale)

Base plan $0 × 1,000 MAW free ⇒ e.g. 5 staff + 30 examiners + 50 repeat logins ≈ <100 MAW ⇒ **$0.00**, no overage. All needed features (default Google, email OTP, external MetaMask, MFA, dashboard chains/allowlist) are in Base; Growth/Scale gates (custom auth, whitelabel, Wallet Services) are untouched by the runbook above. Sapphire Devnet testing is free regardless. Source: https://metamask.com/developer/embedded-wallets#pricing.

## 11. UNVERIFIED items (do not present as fact)

1. Whether Base signup requires a credit card (not stated in fetched docs).
2. Exact Privy free-tier numbers and Privy's ethers-v6 adapter shape (owned by parallel Privy lane).
3. Whether `web3auth.io/docs` legacy URLs permanently redirect or will be retired.
4. Exact allowlist-failure error string/code surfaced by the SDK (docs say "must be allowlisted" without quoting the error).
5. Bundle-size / Vite-8-specific build caveats for `@web3auth/modal` v11 (not quantified in fetched docs — measure with `vite build`).
6. Nov-2025 Web3Auth security-incident scope and whether any pinned-version action is needed (incident pages exist; impact assessment not done in this lane — check before prod).

## 12. Summary (12 lines)

1. MetaMask Embedded Wallets = ex-Web3Auth infra under MetaMask; code/APIs still `web3auth`, canonical docs now `docs.metamask.com/embedded-wallets`.
2. Standard SDKs use SSS key-split (2-of-3: login/network share + device share + backup); TSS no-reconstruction is Enterprise-only MPC Core Kit.
3. Free Base plan = $0 for 1,000 MAW (+$0.05 after); Growth $69/3k, Scale $399/10k — a seminar demo (<100 MAW) provably costs $0.
4. Default Google + Email-OTP need zero external OAuth console — just dashboard Social Connections toggles; custom Google/Auth0/Firebase need Growth+ and change addresses.
5. Sepolia works; `web3auth.connection.ethereumProvider` is EIP-1193 ⇒ `new ethers.BrowserProvider(provider)` drops into existing `contract.js`.
6. Register at developer.metamask.io; allowlist localhost+Vercel; Devnet allows localhost, Mainnet refuses it — wrong setup = dead login or new addresses.
7. Coexists with the extension (MetaMask external wallet on by default); keep `window.ethereum` and embedded providers in separate variables.
8. Custody is self-custodial threshold MPC, but login-account + recovery factors are the real attack surface — say so in the report.
9. Privy wins on setup simplicity, docs readability, and demo robustness; MetaMask wins on verified free tier, brand trust, and chain breadth.
10. Biggest demo risks: network/connection changes silently mint new addresses, default-Google consent shows MetaMask's app name, OTP popups can be blocked.
11. Runbook: dashboard → enable defaults → add Sepolia → allowlist origins → install `@web3auth/modal` → provider-wrap → ethers bridge → Sepolia gate → test matrix.
12. Open verifications: card requirement, Privy numbers, legacy-docs fate, exact allowlist error, Vite bundle size, 2025 incident follow-up.
