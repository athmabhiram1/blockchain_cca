# 14 — Funding & Custody: Sepolia ETH Ops Plan and Embedded-Wallet Security Framing

> Scope: seminar dapp on Ethereum Sepolia (chain ID 11155111). Auth plan: MetaMask (EOA) + Google/email login via embedded EOA wallets (Privy **or** MetaMask Embedded Wallets — one will be chosen by the frontend agent). Demo scale: ~4 wallets (student, staff, admin, spare), each a handful of writes. Budget: $0. Research date: 6 Dec 2026. Primary sources preferred (faucet pages, ethereum.org, provider docs); secondary aggregators flagged where used.

---

## 1. Faucets that work (verified 6 Dec 2026)

Canonical list: ethereum.org "Networks" page lists 10 Sepolia faucets (Alchemy, Chain Platform, Chainstack, ethfaucet.com, Google Cloud Web3, Grabteeth, Infura, OpenFaucet.org, PoW faucet pk910, QuickNode). Source: https://ethereum.org/developers/docs/networks/ (fetched this session). Treat ethereum.org as the alive-list; amounts below come from each faucet's own page/FAQ where fetchable.

### Ranked for this project (need ~0.2 Sepolia ETH across 4 fresh embedded addresses)

| Rank | Faucet | Drip (operator-stated) | Cooldown | Auth / gate | Why this rank |
|---|---|---|---|---|---|
| 1 | **QuickNode multi-chain faucet** (faucet.quicknode.com/ethereum/sepolia) | Base amount **not published**; shown only after you enter an address (per QuickNode FAQ). Blog roundups say "~0.05" — treat as UNVERIFIED | 1 claim / 12 h per network | **No account, no X post, no mainnet balance for the base drip** (per QuickNode FAQ); X post doubles, paid plan up to 4×. Bot-check only | Only faucet whose own FAQ explicitly welcomes brand-new wallets. Fresh embedded EOAs have zero mainnet history, so this is the primary path |
| 2 | **Google Cloud Web3 faucet** (cloud.google.com/application/web3/faucet/ethereum/sepolia) | **0.05 Sepolia ETH** (per Google Cloud page/FAQ) | Rate-limited per Google Account **and** per address (per FAQ) | Google sign-in. A 0.001 ETH mainnet-balance check **may** apply when abuse system flags the request (per FAQ: "not every request gets that check") | Team already has Google accounts; no mainnet ETH needed in the common case. Best second source; claim to 4 different addresses from 1–2 Google accounts |
| 3 | **Sepolia PoW faucet** (sepolia-faucet.pk910.de, operator pk910, listed on ethereum.org and in eth-clients/sepolia repo) | Whatever you mine: live config 6 Dec 2026 shows `minClaim` 0.05 ETH, `maxClaim` 2.5 ETH (`/api/getFaucetConfig`); session cap 12 h | None fixed — mine, stop, claim | **None**: no account, no mainnet balance; browser PoW only | Guaranteed fallback when every gated faucet refuses a fresh wallet. Cost is wall-clock mining time, not money |
| 4 | **Chainlink faucet** (faucets.chain.link) | 0.5 Sepolia ETH + separate 25 test-LINK drip (per Chainlink page, Oct 2026 snapshots) | No cooldown published — expect per-address limit | Connect wallet (MetaMask/WalletConnect/Coinbase). Secondary reports of a front-end gate requiring mainnet LINK for the ETH drip | Largest single drip if it accepts you; try it from the operator's funded MetaMask wallet first, not from fresh embedded addresses |
| 5 | **Alchemy Sepolia faucet** (alchemy.com/faucets/ethereum-sepolia) | **0.1 ETH / 24 h** (page headline, fetched this session) | 24 h per address | **≥0.001 ETH on Ethereum mainnet + sufficient mainnet activity + low existing testnet balance** (Alchmey eligibility FAQ, fetched this session). Fresh embedded wallets **fail** this check | Only useful if a team member's existing mainnet-active EOA claims and then forwards Sepolia ETH to the embedded addresses (allowed: plain value transfer) |
| 6 | **Infura faucet** (infura.io/faucet) | 0.5/day at launch; recent guides report **0.05/day** for registered users | 24 h | Free Infura account + receiving wallet expected to have mainnet history | Backup only; same mainnet-history problem as Alchemy. Amount CONFLICTS across sources — see UNVERIFIED |

### Dead / deprecated — do not plan around these

- **`rpc.sepolia.org` — DEAD (confirmed).** sepolia.org now serves a "discontinued after 3 years" notice; its Asia/Europe RPCs are gone. Older docs and client-repo snippets still cite it. Use PublicNode / dRPC / Alchemy / Infura endpoints from chainlist.org instead.
- **Goerli, Ropsten, Rinkeby, Kovan, Morden — all deprecated/removed.** Any faucet still naming them is stale.
- **Holesky — deprecated Sept 2025** (EF blog "Holesky Testnet Shutdown Announcement", 1 Sept 2025). Faucet guides mentioning Holesky-only drips are outdated; Hoodi is the validator-testnet successor.
- **"Alchemy 0.5 ETH/day, no mainnet check" — STALE.** That figure is from the Goerli era (Alchemy's own Goerli-deprecation blog). Current Alchemy page says 0.1 ETH + mainnet gates.
- **QuickNode "0.05 base / doubles with tweet" — UNVERIFIED as a number.** QuickNode's own FAQ/dapp shows the amount only post-address-entry; the 0.05 figure appears only in third-party roundups. The *no-mainnet-balance, 12 h, no-account* part IS in QuickNode's FAQ and is relied upon below.

---

## 2. Funding plan (ops runbook logic)

### The chicken-and-egg, addressed directly

Embedded wallets in both candidate providers are **EOAs whose addresses derive from the login identity + app configuration**, and the private key is created at (or just before) first login:

- **Privy:** supports *pregenerated* wallets — the app can create a wallet for an email address via API **before** the user logs in (docs.privy.io: "pregenerate wallets for an account, like an email address or phone number, before the user logs in"). So the frontend agent *can* surface addresses early. But the address is still app-scoped and only knowable through the Privy dashboard/API, not computable offline.
- **MetaMask Embedded Wallets (ex-Web3Auth):** address derives from the OAuth `idToken` + verifier/network config via threshold key generation; there is no offline derivation from an email string.

**Therefore: you cannot pre-fund an address before it exists.** The runbook below accepts this: **login once per demo identity → copy the address → fund → verify**. Pre-funding is impossible; pre-*planning* (faucet accounts ready, mining tab open) is what saves demo day. Fund the day before, not live on stage; Sepolia ETH persists in the address regardless of session expiry.

### How much per wallet

Contract profile (`contracts/ComplaintRegistry.sol`): `submitComplaint(bytes32,enum)` = 1 SSTORE-heavy new record + event (~100–150k gas); `updateStatus`/`closeComplaint`/`reopenComplaint`/`setAssignee` = 1–2 SSTORE + event (~40–70k); `addRemark` with ≤500-byte string = calldata-dominated, event `RemarkAdded` carries the full string (~80–200k depending on note length); `requestAppeal` = 1 SSTORE + event (~45–60k). Reads (`getComplaint`, `totalComplaints`) are free off-chain via `eth_call`.

Gas-price basis: Sepolia is near-empty; Routescan's Sepolia gas tracker read ~0–0.001 Gwei on 4 Dec 2026, while Ethereum mainnet averaged ~0.8–2 Gwei through Oct–Nov 2026 (ycharts daily series; note Sepolia ≠ mainnet, used only as a conservative ceiling). Budget at a **conservative 2–5 Gwei** so a congestion spike doesn't break the math:

- 1 average write (~100k gas) @ 3 Gwei ≈ 0.0003 ETH.
- 10 writes ≈ **0.003 ETH**; ×3 safety margin ≈ **0.01 ETH**.
- Fund **0.05 ETH per wallet** (one Google-Cloud drip or one QuickNode base drip each) → 5–15× headroom for retries, deployment (if the deployer is one of the four), and on-stage mistakes.
- **Total need ≈ 0.2 Sepolia ETH** across 4 wallets. Trivially within $0 faucet limits if claimed the day before (cooldowns are the only constraint — hence parallel sources).

---

## 3. Gas math (rough, with sources)

| Write | Est. gas | @ 3 Gwei | Note |
|---|---|---|---|
| `submitComplaint` | 100–150k | ~0.0003–0.00045 ETH | Cold SSTORE of new `Complaint` struct + `ComplaintSubmitted` event. Cf. standard 20k-per-zero-to-nonzero-SSTORE + 21k base + event topics |
| `updateStatus` / `close` / `reopen` / `setAssignee` | 40–70k | ~0.00012–0.0002 ETH | Warm struct rewrite + single event |
| `addRemark` (short note) | 80–120k | ~0.00025–0.00035 ETH | `RemarkAdded` event carries full string as non-indexed data: ~8 gas/byte calldata + LOG costs |
| `addRemark` (500-byte max) | up to ~200k | ~0.0006 ETH | Ceiling; keep demo notes <200 chars to stay near the short-note row |
| `requestAppeal` | 45–60k | ~0.00015 ETH | One flag SSTORE + event |
| 10-tx demo script per wallet | ~0.7–1.2M gas | **~0.002–0.004 ETH** | 0.05 ETH funding = >10× cover |

Sources: gas-price inputs from Routescan Sepolia tracker (Dec 2026 snapshot, ~0 Gwei typical) and ycharts mainnet daily average (~0.8–2 Gwei, Oct–Nov 2026) as ceiling; unit costs from the Ethereum yellow-paper fee schedule as reflected in any standard gas table. Absolute figures are estimates — Section 6 marks the residual uncertainty.

---

## 4. Custody model (security-report paragraphs)

**Privy embedded wallets.** Privy generates each EOA private key *inside a hardware Trusted Execution Environment (TEE)* and immediately splits it with Shamir's Secret Sharing into a 2-of-2 share set: an **enclave share** that never leaves the TEE, and an **auth share** that is encrypted and stored by Privy and released only upon a valid user authentication (email/Google/passkey session issuing short-lived authorization tokens). Source: Privy "How Privy embedded wallets work" (privy.io/blog, Dec 2026 revision — fetched this session) and Privy wallet-infrastructure docs. Neither share alone reveals anything; the full key is reconstructed only inside the enclave at signing time and wiped immediately after — Privy states that not even Privy can access the data inside the TEE. In practice this means **Privy cannot unilaterally sign**: every signature requires a fresh user authentication to release the auth share, and custody is described as self-custodial with the escape hatch of **key export** (the user alone can assemble and export the raw private key to MetaMask/Phantom via the React SDK's `exportWallet`, which runs on a separate origin so neither the app nor Privy sees it). **If Privy is down on demo day, users cannot sign** — signing requires the live enclave + auth-share release (community outage notes, e.g. Oct 2026 webhook/wallet-action degradation, confirm signing pauses during outages). Mitigation for the report: export each demo wallet's key *before* the seminar and hold the four raw keys as a sealed fallback importable into MetaMask; the dapp already supports MetaMask EOAs, so the demo degrades gracefully to plain EOAs with identical contract behavior.

**MetaMask Embedded Wallets (ex-Web3Auth).** The wallet key is created by threshold generation across the user's OAuth login and the Embedded Wallets network, then split with **2-of-3 Shamir's Secret Sharing**: ShareA on the user's device, ShareB encrypted on the storage/network layer retrievable with the OAuth `idToken`, and ShareC as user/recovery factor; any two reconstruct the signing key client-side (tKey/Core-kit flow). Source: MetaMask docs "Architecture" and "SSS Architecture" (docs.metamask.com/embedded-wallets — indexed this session; full page bodies were redirect-blocked, so SSS detail is corroborated by the MetaMask "Introducing Embedded Wallets 2026" announcement and the open metamask-docs GitHub mirror). No single party — not MetaMask, not Google as login provider, not the dapp — holds the full key, and day-to-day signing needs the device share plus a fresh OAuth login. **MetaMask likewise cannot sign alone**, but the corollary is identical: **if the Embedded Wallets network or Google OAuth is down, signing stops** (no network share → no 2-of-3 quorum), and recovery depends on the pre-configured recovery share. Demo-day mitigations are the same as Privy's — pre-export/back up the demo keys (device share / exported EOA key) and keep the MetaMask-extension path as the hot spare — plus the Google-specific items in the risk register (allowed origins, test-user allowlist).

---

## 5. Demo-day risk register

| # | Failure mode | Likelihood | Impact | Mitigation (owner: ops/frontend) |
|---|---|---|---|---|
| 1 | **Faucet dry / gated**: fresh embedded addresses fail Alchemy/Infura mainnet-history checks; Google Cloud flags the 0.001 check; QuickNode base drip too small | High if left to demo day | Demo cannot write | Fund **T-1 day** from 2+ sources in parallel (QuickNode ×4 addresses + Google Cloud ×4 + PoW miner running in a background tab). Verify ≥0.04 ETH each on Sepolia Etherscan. Carry a 5th pre-funded spare EOA ("gas station") that can `transfer` 0.02 ETH to any dry address on stage in seconds |
| 2 | **Embedded-wallet provider outage** (Privy or MetaMask network, or Google OAuth down) | Low but nonzero (Privy status recorded an <1 h wallet-action degradation in Oct 2026) | No logins, no signatures | Pre-export all four demo keys; import into MetaMask备用 profile before the seminar. Dapp supports MetaMask natively, so failover = "switch to MetaMask login," zero contract changes |
| 3 | **Google "unverified app" / access_denied**: OAuth client in Testing mode caps at **100 test users**, refresh tokens expire after **7 days**, and non-allowlisted users get `access_denied`; requesting sensitive scopes triggers the "Google hasn't verified this app" screen (Google production-readiness docs, fetched via secondary summaries) | Certain if misconfigured | Evaluators cannot log in | Request **only** `openid email profile` (non-sensitive sign-in scopes — no verification needed). Add evaluator Gmail addresses as **test users** before the seminar. Screenshot the consent screen in the report as evidence of scope minimalism |
| 4 | **Allowed-origin / redirect mismatch**: embedded SDKs (Privy dashboard / MetaMask dashboard) enforce exact origins; `localhost` vs LAN IP vs deployed URL mismatch = silent login failure | High on Windows seminar laptops + projector networks | Login button spins, no wallet | Register **all three origins** in the provider dashboard the night before (localhost, LAN IP, deployed frontend URL). Rehearse on the actual demo machine |
| 5 | **Free-RPC rate limits / log caps**: Alchemy Free ~15 req/s & 30M CU/mo with 10-block `eth_getLogs` windows; Infura Core 3M credits/day; keyless endpoints (PublicNode/dRPC) no SLA (Chainstack/Dwellir comparisons, Nov 2026) | Medium during timeline scans | Timeline fails to load, looks like contract bug | Use one **keyed** RPC (Alchemy or Infura free tier — ~1M calls/mo is plenty for 4 users), cache reads, keep the event scan window small (this dapp has few complaints), and hardcode a second RPC URL as manual fallback |
| 6 | **Sepolia instability / deprecation drift**: EF's Mar 2025 testnet post scheduled Sepolia EOL 30 Sept 2026; an Oct 2026 eth-clients/sepolia commit extends support "long-term through 2027," but tooling still rots (cf. `rpc.sepolia.org` death above) | Low for Dec 2026 | RPC/explorer links in slides die | Pin working RPC + Sepolia Etherscan links in the runbook; note the LTS extension in the report with the commit cited as UNVERIFIED-detail |
| 7 | **Appeal/role misconfiguration mistaken for funding failure**: staff-only writes revert `NotStaff`/missing role; out-of-gas vs revert confusion on stage | Medium | "Faucet didn't work" misdiagnosis | Assign roles (admin/staff EOAs) in the deploy script; rehearse one full lifecycle (submit → review → remark → resolve → appeal → reopen) on the funded addresses T-1 |

---

## 6. What NOT to do: paymaster / gasless sponsorship (out of scope)

Do **not** build ERC-4337 gas sponsorship for this seminar. A paymaster is not a faucet alternative — it is a second infrastructure stack: (a) users must hold **smart accounts** (ERC-4337 or EIP-7702-delegated), not the plain EOAs Privy/MetaMask-Embedded issue by default; (b) a **bundler** (Pimlico Alto, Alchemy Rundler — both open-source but self-hosting needs an executor wallet, mempool handling, ERC-7562-safe validation) must package UserOperations; (c) a **paymaster contract + verifying/sponsorship service + dashboard policy** (allowed methods, spend caps) must authorize and settle gas; (d) sponsorship is **billed** — providers charge per-UserOp plus 5–25% gas markup (Alchemy Gas Manager, Pimlico per-UserOp pricing), or a flat plan (ZeroDev from $69/mo/10k ops) — and the Sepolia paymaster still needs its own Sepolia ETH deposit, which just moves the faucet problem. Privy itself defaults to Pimlico's public bundler and requires the team to configure bundler + paymaster URLs per network before production (Openfort 2026 provider comparison). For a $0, 2-day build whose writes cost ~0.0003 ETH each and whose users number four, the paymaster adds smart-account migration, two new services, billing surface, and policy audit for zero pedagogical gain. Direct-fund the four EOAs (Section 2) and document the paymaster as **future work for mainnet**, where real gas costs would justify it. (Pricing/market figures in this paragraph are from secondary 2026 comparisons — marked UNVERIFIED below — but the architectural claim needs no market data: ERC-4337 sponsorship fundamentally requires accounts + bundler + paymaster + funded policy.)

---

## (a) Funding runbook (numbered steps, amounts)

1. **T-2 days — accounts ready.** Operator creates/signs into: Google account (Cloud faucet), optional Infura/Alchemy accounts (only for the operator's own mainnet-active EOA), Privy **or** MetaMask-Embedded dashboard with all three demo origins allowlisted, one keyed Sepolia RPC (Alchemy/Infura free tier).
2. **T-1 day — create the four wallets.** On the demo machine, log in once per demo identity through the dapp's embedded flow (student Gmail, staff Gmail, admin Gmail, spare Gmail). Copy each shown address into the runbook table. (Privy alternative: pregenerate the four wallets from the dashboard/API before login — same table.)
3. **T-1 day — claim, in parallel.** For **each** of the 4 addresses: QuickNode faucet (base drip, no account) → then Google Cloud faucet (0.05 ETH, Google sign-in). If either refuses an address, leave the PoW faucet mining on that address in a background tab (min-claim 0.05 ETH). Target **≥0.04–0.05 ETH per wallet; 0.2 ETH total**.
4. **T-1 day — operator top-up (conditional).** If any address is still dry, claim Alchemy 0.1 ETH or Infura 0.05–0.5 ETH to the operator's **own mainnet-active EOA** and `transfer` 0.05 ETH to the dry embedded address (plain value transfer, ~21k gas ≈ dust).
5. **T-1 day — verify.** Check all four balances on Sepolia Etherscan; run one full lifecycle rehearsal (submit → UnderReview → remark → Resolved → appeal → reopen) and re-check balances (expect ≤0.005 ETH spent).
6. **T-1 day — export fallback.** Export/backup each demo wallet key (Privy `exportWallet` / MetaMask Embedded device-share backup) into a sealed envelope; import into a spare MetaMask profile. Test one MetaMask login.
7. **Demo day — carry spares.** Spare funded EOA + second RPC URL on a slide/note card. If a wallet reads empty on stage: transfer 0.02 ETH from the spare (confirms in ~1 Sepolia block) rather than touching a faucet live.
8. **After — write-up.** Record actual tx hashes + gas used per method in the report appendix; replaces the Section 3 estimates with measured figures.

## (b) Custody paragraphs (for the security report — paste-ready)

> **Privy (if chosen).** Each demo wallet is an EOA whose private key is generated inside a Privy hardware Trusted Execution Environment and immediately split (Shamir's Secret Sharing, 2-of-2) into an enclave share that never leaves the TEE and an auth share released only upon valid Google/email authentication via short-lived authorization tokens; the full key exists only inside the enclave for the duration of a signature and is then wiped, so Privy itself cannot sign unilaterally. Users authenticate with familiar credentials, need never handle seed phrases, and retain a self-custody escape hatch via one-time private-key export (`exportWallet`) that neither the app nor Privy can observe. Provider outage or login-method loss suspends signing until service/auth is restored, which is why the demo carries pre-exported keys and a MetaMask-Extension fallback path.
>
> **MetaMask Embedded Wallets (if chosen).** Each demo wallet is an EOA whose key is created by threshold generation between the user's Google OAuth identity and the Embedded Wallets network, then split with 2-of-3 Shamir's Secret Sharing across the device, the network store (retrievable with a fresh OAuth `idToken`), and a recovery factor; signing reconstructs the key client-side only when a quorum of shares is present, so no single party — MetaMask, Google, or the dapp — can transact alone. Users get passwordless Google login with no seed phrases, at the cost of depending on the Embedded Wallets network and Google OAuth availability for every signature. The demo mitigates this with pre-backed-up shares/exported keys and the same MetaMask-Extension fallback, plus strict OAuth scope hygiene (`openid email profile` only) and pre-registered test users.

## (c) UNVERIFIED items (do not cite as fact without re-checking on the day)

1. QuickNode base-drip size ("~0.05 ETH" in roundups; QuickNode shows it only post-address-entry).
2. Chainlink faucet's current per-address cooldown and whether the front-end mainnet-LINK gate applies to the ETH drip (reports conflict; page showed "no cooldown" in Oct 2026 snapshots).
3. Infura faucet's current daily amount (0.5 at launch vs 0.05 in recent guides).
4. Exact Sepolia gas price on demo day (Section 3 budgets a 2–5 Gwei ceiling; verify against the live tracker morning-of).
5. Sepolia LTS-through-2027 extension detail (Oct 2026 eth-clients/sepolia commit; extension direction confirmed by two aggregators, commit hash not independently verified).
6. Paymaster provider pricing/markup figures (secondary 2026 comparisons; architecture argument stands regardless).
7. MetaMask Embedded SSS/dashboard specifics (docs pages redirect-blocked during research; corroborated via announcement + GitHub mirror — refresh links before citing page numbers).

---

## 12-line summary

1. Need only ~0.2 Sepolia ETH total: fund 4 fresh embedded EOAs with 0.05 ETH each (10 writes ≈ 0.003 ETH; 0.05 = 10×+ headroom).
2. You cannot pre-fund before first login — embedded addresses exist only after login (Privy can pregenerate via API); runbook = login → copy address → fund → verify T-1 day.
3. Ranked faucet order: QuickNode (no-account, new-wallet-friendly) → Google Cloud 0.05 ETH (Google sign-in) → PoW faucet pk910 (no-auth fallback) → Chainlink 0.5 (try from funded EOA) → Alchemy/Infura via operator forward.
4. Alchemy (0.1/24 h) and Infura gates (≥0.001 mainnet ETH + activity) reject fresh embedded wallets — use them only through the operator's own mainnet-active EOA.
5. `rpc.sepolia.org` is confirmed dead (sepolia.org discontinued); Goerli/Ropsten/Rinkeby/Kovan/Holesky are deprecated — don't cite them.
6. Gas math: simple writes 40–70k gas, submit 100–150k, remarks up to ~200k at max length; ~0.0003 ETH/tx at conservative 3 Gwei.
7. Privy custody: TEE-generated key, 2-of-2 SSS (enclave + auth share), user-auth-gated signing, exportable; Privy cannot sign alone, but signing halts if Privy is down.
8. MetaMask Embedded custody: 2-of-3 SSS (device + network/OAuth + recovery), quorum-reconstructed client-side; no party signs alone, but network/OAuth outage halts signing.
9. Top demo-day risks: faucet dryness, provider/Google outage, unverified-app/test-user OAuth block, origin mismatch, free-RPC caps — each has a T-1 mitigation in §5.
10. Google OAuth: stay on `openid email profile` (non-sensitive, no verification), pre-add evaluator Gmails as test users (100-user Testing cap, 7-day token expiry).
11. No paymaster/gasless: ERC-4337 needs smart accounts + bundler + paymaster + funded policy + per-UserOp markup — a second stack for zero gain on 4 wallets and $0/2 days.
12. Demo-day posture: all wallets funded + rehearsed T-1, exported keys + MetaMask fallback + spare funded EOA + backup RPC carried on stage; amounts re-verified morning-of.
