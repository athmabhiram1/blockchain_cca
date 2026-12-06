# Social login — decision + runbook (Google/email, MetaMask kept)

Decision date: 6 Dec 2026. Status: DECIDED — **Privy, plain embedded EOAs,
email-OTP first + Google second, MetaMask path untouched, no paymaster/gasless.**
Cost: **$0** (proof below). Frontend integration is a separate, later task for
the frontend agent — this document is the complete handoff for it.

Evidence: `docs/research/v2/12-privy-integration.md` (Privy runbook + $0 table),
`docs/research/v2/13-metamask-embedded.md` (alternative + head-to-head),
`docs/research/v2/14-funding-and-custody.md` (faucets, funding runbook, custody,
risk register). Read those before implementing; this page is the verdict, not
the detail.

## 1. Verdict

| | Privy (chosen) | MetaMask Embedded (fallback) |
|---|---|---|
| Free tier | $0: 0–500 MAU, 50k signatures/mo | $0: 1,000 MAW |
| Sepolia (11155111) | Supported, code-configured | Supported |
| Ethers v6 fit | EIP-1193 provider → `new ethers.BrowserProvider()` — same seam as MetaMask | Same pattern (`connection.ethereumProvider`) |
| Email login | Zero-config OTP toggle | Supported |
| Google login | Default-credentials toggle, no Cloud Console | Dashboard Social Connections, no console |
| Docs/ergonomics | Clearer; runbook already mapped to our `contract.js` | Packages still `web3auth`-named; more caveats |

Privy wins on setup simplicity and demo robustness; MetaMask Embedded wins on
brand trust and free-tier headroom. Either is defensible — if Privy signup
asks for a credit card or otherwise blocks, switch to the MetaMask Embedded
runbook in `13-metamask-embedded.md` without redesigning anything: both expose
an EIP-1193 provider and both issue plain EOAs.

Explicitly OUT: paymaster/gasless sponsorship (ERC-4337 needs smart accounts +
bundler + paymaster + funded policy + per-UserOp markup — a second stack for
zero gain when 4 wallets × ~10 writes cost ~0.003 ETH total, faucet-free).

## 2. Why this stays $0

Demo usage (~5–20 MAU, ~100–300 signatures, $0 testnet volume) sits under 5%
of Privy's free allowances (500 MAU / 50k signatures). Email OTP and default
Google login are included toggles. Sepolia ETH comes from free faucets
(~0.2 ETH total need — valueless testnet funds). No paymaster, no paid plan,
no upgrade trigger reachable. Full table in `12-privy-integration.md` §(b).

## 3. Owner-executed steps (need YOUR browser — cannot be automated)

1. **Dashboard (5 min):** https://dashboard.privy.io → create app (Web) → copy
   the **App ID** (public, safe for `VITE_*`).
2. **Login methods:** enable **Email** first; enable **Google** (default
   credentials — no Google Cloud Console) second.
3. **Allowed origins:** add `http://localhost:5173` NOW; add the Vercel URL at
   deploy time. Missing origin = silent login failure — this is the #1 trap.
4. **Wallets (T-1 day, after frontend integration):** log in once per demo
   identity (student / staff / admin / spare) → copy each embedded address →
   fund per §4 → verify ≥0.04 ETH each on Sepolia Etherscan. Wallets do not
   exist before first login — pre-funding is impossible; pre-planning is the
   substitute.

## 4. Funding runbook (condensed — full version in `14-funding-and-custody.md`)

- Need: **0.05 ETH × 4 wallets ≈ 0.2 Sepolia ETH total** (>10× headroom; one
  10-tx demo script costs ~0.002–0.004 ETH).
- Order: **QuickNode faucet** (no account, new-wallet-friendly) → **Google
  Cloud faucet** (0.05 ETH, Google sign-in) → **PoW faucet pk910** (mine,
  no-auth fallback) → **Chainlink** (0.5, try from a funded wallet) →
  **Alchemy/Infura via the operator's own mainnet-active EOA**, then plain
  `transfer` to the embedded address. Alchemy (0.1/24h) and Infura gates
  (≥0.001 mainnet ETH + activity) REJECT fresh embedded wallets — never send
  the team to them first.
- Carry a 5th pre-funded spare EOA on demo day: a 0.02 ETH transfer confirms
  in ~1 Sepolia block and beats any live faucet visit.
- `rpc.sepolia.org` is DEAD; never cite it. Goerli/Ropsten/Rinkeby/Kovan are gone.

## 5. Integration spec for the frontend agent (do not start yet)

Full step-by-step in `12-privy-integration.md` §(a). Shape of the change:

- `npm i @privy-io/react-auth viem` (check React 19 peers at install).
- New `VITE_PRIVY_APP_ID` in `frontend/.env` + `.env.example` + Vercel env.
- `main.jsx`: wrap in `PrivyProvider` (Sepolia default + supported chain,
  `createOnLogin: "users-without-wallets"`).
- New `src/lib/privySigner.js` returning the SAME `{ provider, signer, address, chainId }`
  shape as `getSignerInfo()` — everything downstream (`getWriteContract`,
  `parseTxError`, views) stays untouched.
- Write path: embedded account → Privy signer; MetaMask account → existing
  `getSignerInfo()`; `ensureSepolia()` stays MetaMask-branch-only.
- Untouched: `getReadProvider`, `getReadContract`, `queryChunked`,
  `buildTimeline`, ABI file, all contract/test/ignition files.
- QA: MetaMask-only regression · email-login submit → staff update ·
  Google-login appeal · login/logout switching · localhost AND Vercel origins.

## 6. Custody paragraphs (for the report — do not reword into stronger claims)

- **Privy:** keys are TEE-generated and split 2-of-2 (enclave share + auth
  share); signing is user-auth-gated and exportable. Privy alone cannot sign —
  but if Privy is down, signing halts. Accurate label: *non-custodial MPC,
  provider-dependent availability.*
- **MetaMask Embedded (if used):** 2-of-3 share split (login/network + device +
  backup), reconstructed client-side; no single party signs alone; login or
  network outage halts signing.
- Staff demo wallets stay operator-created, operator-funded, and disclosed as
  such. Never claim "fully self-custodial" or "decentralized login".

## 7. What this task did NOT do (explicitly left out)

- No `frontend/` file was created, edited, or installed into (per owner order).
- No Privy dashboard app was created (needs the owner's browser/Google account).
- No wallets were created or funded (impossible before the integration exists).
- Sepolia deploy + Vercel env wiring still belong to their own later tasks.
