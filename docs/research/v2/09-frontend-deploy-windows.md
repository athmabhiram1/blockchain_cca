# 09 — Frontend deploy on Vercel + Windows dev (Vite vs Next.js)

> Scope: client-side wallet dapp (React 19, ethers v6, MetaMask, no backend, no SSR).
> Current choice: Vite. Question: should we switch to Next.js for Vercel?
> Short answer: **no — stay on Vite.** Details + exact settings below.

Repo state at time of writing: `frontend/package.json` has `dev: vite`, `build: vite build`,
`preview: vite preview --port 4173`; `vite.config.js` is a plain React plugin + port 5173;
`.env.example` already uses `VITE_CONTRACT_ADDRESS / VITE_CHAIN_ID / VITE_DEPLOYMENT_BLOCK / VITE_RPC_URL`.
That is already the correct shape for Vercel — no migration needed.

---

## 1. Vite on Vercel — exact settings

### 1.1 Framework preset / build / output

Vercel auto-detects Vite and applies the right defaults; you normally change nothing.
Per the official docs:

| Setting | Value |
|---|---|
| Framework Preset | `Vite` (auto-detected from the `vite` dependency; override via `vercel.json` `"framework": "vite"` or Project Settings only if detection fails) |
| Build Command | `npm run build` (Vercel runs the `build` script from `package.json`, falling back to `vite build`) |
| Output Directory | `dist` |
| Install Command | `npm install` (default; leave alone) |
| Development Command | `vite --port $PORT` (only relevant to `vercel dev`) |
| Node.js version | 24.x or default (see §4.9; Node 24 LTS is GA on Vercel; Node 26 is now the default for new projects — either builds a static Vite site fine) |

Sources:

- Vite on Vercel: https://vercel.com/docs/frameworks/frontend/vite
- Vite static deploy / Vercel tab (`npm run build` → `dist`, CLI `vercel`, Git import): https://vite.dev/guide/static-deploy
- Configure a build (presets, build/output/install overrides): https://vercel.com/docs/builds/configure-a-build
- Node versions (24.x GA; 26.x default; `engines.node` override): https://vercel.com/docs/functions/runtimes/node-js/node-js-versions and https://vercel.com/changelog/node-js-24-lts-is-now-generally-available-for-builds-and-functions

### 1.2 Is `vercel.json` needed? (Usually only for SPA rewrites)

No `vercel.json` is required for a standard Vite deploy. Add one **only** for deep-linking,
because a Vite SPA serves a single `index.html`:

```json
{
  "$schema": "https://openapi.shields.io/vercel.json",
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Official SPA guidance is exactly this rewrite; Vercel notes that if `cleanUrls: true`
is set you must drop the `.html` extension (i.e. destination `/` not `/index.html`).
Multi-Page-App mode is recommended by Vite for production builds but is irrelevant here —
this dapp is a true SPA.

Important nuance for THIS app: the brief mentions "client-side routes / `?id=` query params".
**Query strings (`?id=5`) need no rewrite at all** — the browser requests `/`, Vercel serves
`index.html`, and React reads `location.search`. The rewrite is only needed if you later add
real path routes (`/complaint/5` with react-router). Recommend: add the rewrite file now
(1 file, 8 lines) so both patterns work and nobody revisits this.

Sources:

- "Using Vite to make SPAs … add [this] `vercel.json`": https://vercel.com/docs/frameworks/frontend/vite
- Rewrites reference (including SPA example): https://vercel.com/docs/project-configuration/vercel-json
- Vite build output `dist`, `vite preview` is not a production server: https://vite.dev/guide/static-deploy

### 1.3 Env vars (`VITE_*`)

- Client code reads `import.meta.env.VITE_*`. Only `VITE_`-prefixed vars are exposed to the
  bundle; anything else is server/build-time only. `VITE_*` values must **never** hold secrets —
  they are baked into the JS served to every visitor.
  Source: https://vite.dev/guide/env-and-mode
- On Vercel, set them in Project Settings → Environment Variables (per environment:
  Production / Preview / Development). To expose Vercel system vars (e.g. `VERCEL_ENV`)
  to a Vite build, prefix them: `VITE_VERCEL_ENV`. Env changes apply to **new deployments
  only** — you must redeploy after editing.
  Sources: https://vercel.com/docs/environment-variables and https://vercel.com/docs/frameworks/frontend/vite
- This app's vars map 1:1: `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`,
  `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL`. All are public by design (contract address,
  RPC endpoint key — see §5 on allowlists).

### 1.4 Preview vs Production

- Pushing to the production branch (`main`) → Production Deployment; any other branch/PR →
  Preview Deployment with its own URL. Both build identically; they differ only in which
  scoped env values they receive. Standard Git-integration flow, same as any Vite project.
  Sources: https://vite.dev/guide/static-deploy ("all subsequent pushes to branches will
  generate Preview Deployments … Production Branch … Production Deployment") and
  https://vercel.com/docs/environment-variables (per-environment scoping).

### 1.5 Would Vite fail on Vercel?

No known failure mode for this stack. Vercel's Vite preset exists precisely for this:
`vite build` → static `dist` → global CDN. There are no servers, functions, or image
optimizers to misconfigure. Build-time Node is 24.x/26.x; Vite 8 + React 19 build cleanly
on both. The only real deploy breakers are Windows-side mistakes (case-sensitive imports,
CRLF, committed `.env.local`) covered in §4 — all of which break **any** framework equally.

---

## 2. Next.js on Vercel — what it adds (and costs) for a wallet dapp

### 2.1 What SSR / App Router gives you (mostly nothing here)

Next.js on Vercel is a full-stack framework: SSR, ISR, streaming, Server Components,
Route Handlers, middleware, image/font optimization.
Source: https://vercel.com/docs/frameworks/full-stack/nextjs

For THIS app none of those pull weight:

| Next.js feature | Value to this dapp |
|---|---|
| SSR / streaming / ISR / PPR | ~Zero. All chain reads go through the user's MetaMask (`BrowserProvider`) or a public RPC at runtime; nothing can be pre-rendered on the server. SEO is irrelevant for an authenticated demo dashboard. |
| Route Handlers / server actions / middleware | None — spec says no backend. Adding them just to "use Next.js" creates billable Function invocations on the free tier for no reason. |
| `next/image`, `next/font` | Marginal. One demo with no image pipeline; Vite serves static assets from `dist` with zero config. |
| Static export (`output: 'export'` → `out/`) | This is the only Next.js mode that makes sense here — i.e. **using Next.js as a worse Vite**: you lose all server features (see unsupported list below) and keep only the complexity. Source: https://nextjs.org/docs/app/guides/static-exports |

### 2.2 `"use client"`, `window.ethereum`, hydration

This is the central wallet-compatibility tax:

- In the App Router, pages/layouts are **Server Components by default**. Anything touching
  browser-only APIs (`window.ethereum`, `localStorage`, `navigator`) or React hooks
  (`useState`, `useEffect`) **must** live in a file starting with `'use client'`.
  Source: https://nextjs.org/docs/app/getting-started/server-and-client-components
- The canonical ethers v6 pattern is inherently client-only:

  ```js
  // docs.ethers.org getting-started: MetaMask / injected providers
  provider = new ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  ```

  Source: https://docs.ethers.org/v6/getting-started/
- In Next.js this code crashes the prerender (`window is not defined` / `window.ethereum`
  undefined during SSR) unless it is deferred to `useEffect` + `typeof window !== 'undefined'`
  guards, or the whole page is force-dynamic / client-only. Community reports of exactly
  this failure (`window.ethereum` + `Web3Provider` breaking after the Next 12→13 upgrade)
  are textbook: the fix is always "move it into `useEffect`". In Vite the same code just
  runs — there is no server pass to guard against.
- Hydration mismatch is the follow-on risk: any server-prerendered HTML that disagrees
  with the first client render (e.g. "Not connected" vs connected wallet state, chain id,
  block number) produces React hydration warnings/errors. The standard mitigations
  (dynamic import with `ssr: false`, mounting gates, `useEffect`-only state) all add code
  whose only purpose is to work around a server renderer the app doesn't need.

Bottom line: with Next.js, **every wallet component becomes a `'use client'` island behind
mounting guards**; with Vite, the entire app is already client-side and none of this exists.

### 2.3 Build complexity

- Vite: `vite build` → `dist`. One bundler, one output dir, no server bundle.
- Next.js (server mode): `next build` compiles client + server graphs, RSC payloads,
  prerender analysis, function manifests. Slower builds, larger failure surface, and on
  Vercel each dynamic route becomes a Function (cold starts, duration limits, free-tier
  Active-CPU/Invocation metering).
- Next.js (static export): `output: 'export'` + `next build` → `out/`, with a hard
  unsupported list: no dynamic routes without `generateStaticParams`, no Route Handlers
  reading the request, no cookies/headers/rewrites/redirects/middleware/ISR/`next/image`
  default loader/Server Actions. You pay the Next.js toolchain cost and are forbidden
  from using the features that justify it.
  Source: https://nextjs.org/docs/app/guides/static-exports ("Unsupported Features").

### 2.4 Env vars (`NEXT_PUBLIC_*`)

Same build-time-inlining model under a different prefix: only `NEXT_PUBLIC_*` is inlined
into the browser bundle (`process.env.NEXT_PUBLIC_X` → hard-coded string); dynamic lookups
(`process.env[name]`) are **not** inlined; values freeze at `next build` time; non-prefixed
vars stay server-only. And the same Vercel rule applies: changes require a redeploy.
Source: https://nextjs.org/docs/app/guides/environment-variables and the
"Troubleshooting" table at https://vercel.com/docs/environment-variables
(`NEXT_PUBLIC_` undefined in browser → missing prefix / dynamic lookup / wrong environment).

Migration cost if you switched: rename every `import.meta.env.VITE_*` → 
`process.env.NEXT_PUBLIC_*`, add `'use client'` + mount guards to every component,
replace `vite.config.js` with `next.config.js` (`output: 'export'`), move `dist` → `out`
expectations, re-test the whole wallet flow. Estimated 0.5–1 day of pure churn on a
<2-day budget — with zero user-visible gain.

### 2.5 Where Next.js genuinely helps (and why none apply)

- SEO / social unfurling (server-rendered meta + OG images) — not needed for a demo dashboard.
- Server routes to hide API keys / proxy RPC — explicitly out of scope (no backend); and the
  correct fix for RPC keys is provider allowlists (§5), not a proxy function.
- Team already fluent in Next.js App Router — not the case; current code is Vite + React.

---

## 3. Decision matrix + recommendation

| Criterion | Vite (SPA, `dist`) | Next.js server (App Router) | Next.js static export (`out/`) |
|---|---|---|---|
| Build simplicity | `vite build`, one static bundle | Client+server graphs, RSC, prerender analysis | `next build` + export constraints |
| Deploy simplicity on Vercel | Preset `Vite`, zero config; optional 8-line SPA rewrite | Zero-config too, but every dynamic route = a Function to monitor | Preset + `output:'export'`; rewrites/headers/middleware forbidden |
| Wallet compatibility (`window.ethereum`, ethers v6 `BrowserProvider`) | Native — no server pass, no guards | Every wallet touch needs `'use client'` + `useEffect`/`typeof window` guards; hydration-mismatch risk | Same guards (Client Components still prerender to HTML at build) |
| Bundle size | Only what you import (React + ethers) | + Next.js runtime + RSC payload overhead | + Next.js runtime, minus server features |
| Windows dev friction | `npm run dev` → instant HMR on :5173 | `next dev` heavier, slower cold start, more file-system watching on long Windows paths | Same as server minus runtime |
| Time-to-demo (<2 days, AI agents) | ~0 migration; agents know this shape cold | 0.5–1 day churn (directives, guards, config, re-test) | 0.5 day churn for Vite-with-extra-steps |
| SSR need | None (all data is per-wallet, runtime) | Actively harmful (nothing to pre-render) | N/A by construction |
| Vercel free tier (Hobby: 100 GB transfer, 1 M CDN req, 1 M invocations, 4 CPU-hrs; static hosting essentially free) | Static `dist` on CDN; ~zero metered compute | SSR/Functions consume Active CPU + invocations per visit | Same as Vite, but you paid migration cost to get there |

Hobby-tier figures: https://vercel.com/docs/plans/hobby and https://vercel.com/docs/limits
(Hobby = personal/non-commercial, hard caps, no pay-as-you-go — fine for a seminar demo;
a commercial client site would need Pro.)

### Recommendation: **stay on Vite. Do not adopt Next.js for this app.**

Reasoning:

1. The app is 100% client-side (MetaMask signing + public RPC reads). SSR contributes
   nothing and actively fights the wallet integration (`'use client'` + hydration guards
   on every component).
2. Vite-on-Vercel is a first-class, zero-config path (`npm run build` → `dist`); there is
   no reliability or performance reason to switch.
3. With <2 days and AI agents, the Next.js migration is pure schedule risk (renames,
   directives, export constraints, full wallet-flow re-test) for zero demo-visible benefit.
4. If SEO/server features are ever needed later, that is a deliberate rewrite decision —
   not a pre-demo optimization.

Exact Vercel settings for the chosen option: see table in §1.1 + the SPA `vercel.json`
rewrite in §1.2 + env setup in §1.3. Nothing else.

---

## 4. Windows optimization checklist (PowerShell + Node 24 + npm 11)

Target: Windows 10/11, Windows PowerShell 5.1 *and* PowerShell 7 (`pwsh`), Node 24, npm 11.
CI/build reference (Vercel Linux) is case-sensitive — most items below exist to keep
"works on my machine" === "works on Vercel".

- [ ] **1. Know which shell you are in.** ` $PSVersionTable.PSVersion`. Only PowerShell 7+
  supports `&&`/`||` (pipeline-chain operators). Windows PowerShell 5.1 (the inbox default)
  does **not**: `npm run build && node x` → `The token '&&' is not a valid statement
  separator in this version`. Either `winget install --id Microsoft.PowerShell` and use
  `pwsh`, or write 5.1-compatible commands (`;`, or `; if ($?) { … }` / `$LASTEXITCODE`).
  Sources: PowerShell chain-operator history (e.g. https://stackoverflow.com/questions/2416662/what-are-the-powershell-equivalents-of-bashs-and-and-operators),
  5.1-vs-7 field reports (https://devgex.com/en/article/00044490,
  https://www.xjavascript.com/blog/the-token-is-not-a-valid-statement-separator-in-this-version).
- [ ] **2. Never rely on `&&`/`||` in terminal instructions or chained one-liners.**
  Prefer two separate commands, or `;`-separated steps when ordering (not success-gating)
  is all you need. (npm *scripts* themselves run under `cmd.exe`/`sh`, so `&&` inside
  `package.json` scripts is fine — the trap is *typing* `&&` at a 5.1 prompt.)
- [ ] **3. Use `cross-env` for any `FOO=bar` inline env in npm scripts.**
  `NODE_ENV=production vite build` works in bash/Git-Bash but breaks under `cmd.exe`;
  PowerShell-ism (`$env:FOO='x'; …`) breaks under `cmd.exe` because npm hands the script
  to `cmd.exe`, not PowerShell. `cross-env NODE_ENV=… <cmd>` works everywhere.
  Source: https://jescalada.com/blog/2025-11-05-setting-node-env-npm-scripts-windows and
  https://github.com/kentcdodds/cross-env. (This repo currently needs no inline env —
  keep it that way; reach for `cross-env` the moment one appears.)
- [ ] **4. Path separators: forward slashes in code/config, never hard-coded `\`.**
  JS/TS imports, Vite config, and `vercel.json` globs must use `/`. Use `path.join` /
  `path.resolve` in Node scripts. A `.\`-style path committed to a config breaks the
  Linux build.
- [ ] **5. Line endings: enforce LF via `.gitattributes`.** Commit a `.gitattributes`
  with `* text=auto eol=lf` (plus `*.bat text eol=crlf` if any `.bat` files exist) so
  checkout on Windows doesn't sprinkle CRLF into shell scripts / Hardhat artifacts.
  Vite/esbuild tolerate CRLF, but Hardhat-compiled artifacts, `.sh` helpers, and diff
  noise do not.
- [ ] **6. File-name case: the #1 Windows→Vercel deploy killer.** NTFS is
  case-preserving but case-**insensitive** (`import './App'` finds `app.jsx` locally);
  Vercel's Linux build is case-**sensitive** and the build fails (`Module not found`).
  Rules: (a) keep `core.ignorecase=true` (the default Git-for-Windows probes — do NOT
  flip it to `false`; the docs warn of "unexpected behavior"); (b) always import with
  exact on-disk case; (c) rename case-only via `git mv Old tmp && git mv tmp new`
  (Explorer/`mv` renames are invisible to Git under `ignorecase=true`); (d) adopt
  all-`kebab-case` (or lowercased) filenames for components/assets so case drift is
  impossible; (e) never have two paths differing only by case in one commit.
  Sources: https://gitforwindows.org/file-names-branch-names-path-quotation-executable-bit-and-file-modes-core-filemode.html,
  https://learn.microsoft.com/en-us/windows/wsl/case-sensitivity,
  https://www.softwarecraftsperson.com/posts/2021-05-15-git-case-sensitivity,
  https://www.hanselman.com/blog/git-is-casesensitive-and-your-filesystem-may-not-be-weird-folder-merging-on-windows.
- [ ] **7. Pin the toolchain: `engines`, `.nvmrc`, lockfile.** Add
  `"engines": { "node": "24.x" }` to both `package.json`s (root + `frontend/`) so Vercel
  builds on the same major as local dev (Vercel honors `engines.node`; 24.x is LTS,
  26.x is the newest default). Commit `package-lock.json` (npm 11) and install with
  `npm ci` in any CI/docs instruction. Optionally add `.nvmrc` (`24`) for `nvm-windows`
  / `fnm` users. Source: https://vercel.com/docs/functions/runtimes/node-js/node-js-versions.
- [ ] **8. No `NODE_OPTIONS` hacks needed — and don't add any.** Vite 8 on Node 24 needs
  no `--max-old-space-size` / OpenSSL-legacy flags (those belonged to Node 16/17 +
  webpack 4/5 eras). If a future build OOMs on the 8 GB Vercel Hobby builder, raise it
  in `vercel.json`/dashboard — don't cargo-cult flags into every dev's shell.
- [ ] **9. Match the Vercel Node major locally.** Develop on Node 24 (LTS) even though
  Vercel's newest default is 26.x — 24 is supported on Vercel (`24.x` in settings or
  `engines`) and avoids surprises from the newest runtime. Verify a deploy with
  `node -v` in the build command or `process.version` logging per the Vercel docs.
- [ ] **10. Long paths: enable Win32 long paths + keep the repo shallow.** Windows
  `MAX_PATH` (260 chars) still bites `node_modules` (ethers + Vite trees are deep).
  Enable via Group Policy / `LongPathsEnabled` registry and `git config --system
  core.longpaths true` (Git for Windows). Keep the checkout short
  (`C:\dev\casestudy_cca`, not nested under OneDrive-synced deep folders — OneDrive
  also adds sync locks during `npm install`).
- [ ] **11. Two-terminal dev loop (Hardhat node + Vite).** In VS Code open two
  terminals (PowerShell 7 if installed): T1 `npx hardhat node` (chain on
  `127.0.0.1:8545`, keep running), T2 `cd frontend; npm run dev` (:5173). Vite HMR
  proxies nothing by default — point `VITE_RPC_URL` at `http://127.0.0.1:8545` for
  local, and at the hosted RPC only for Sepolia/Vercel. Never `Ctrl+C` T1 mid-demo.
- [ ] **12. Pre-deploy gate (runs on Windows, catches Linux failures).** Before every
  push: `npm run build` (contracts) → `npx hardhat test` → `cd frontend; npm run build`
  → `npm run preview` and click through Connect/Submit/Track. Add a CI job (GitHub
  Actions `ubuntu-latest`) running the same three commands — Linux CI is the cheapest
  case-sensitivity and path-separator check available.

---

## 5. Vercel deployment of the dapp (frontend-only)

### 5.1 No server needed — static hosting is the whole story

The dapp is static files (`dist/`) + browser → blockchain RPC. No SSR, no API routes,
no Vercel Functions. Vercel serves `dist` from its global CDN; allJson-RPC traffic goes
directly from the visitor's browser to the RPC provider (Alchemy/Infura) or through
MetaMask's injected provider. Nothing in §1 requires a server, and adding one (Next.js
Route Handlers, `/api/*` functions) would only add cold starts and free-tier metered
compute for zero benefit.

### 5.2 Setting `VITE_*` on Vercel

Dashboard → Project → Settings → Environment Variables → Add each key
(`VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`, `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL`),
scoped to Production *and* Preview (Preview gets Sepolia values too, or a separate test
contract). `.env` files: commit only `.env.example`; keep real `.env` / `.env.local`
git-ignored (Vite loads `.env`, `.env.local`, `.env.[mode]` with mode-specific precedence;
existing process env wins — see https://vite.dev/guide/env-and-mode).
Bulk-import via "Import .env" paste; then **Redeploy** (env edits never apply retroactively).
Source: https://vercel.com/docs/environment-variables.

### 5.3 Secrets hygiene

- `VITE_*` values ship in plaintext JS to every visitor — by construction they are public.
  Contract address / chain id / deployment block / RPC *public endpoint key* are fine here.
- Never put private keys, deployer mnemonics, or Infura "API Secret" (secret-key auth)
  in any `VITE_*` var, `.env` file, or the repo. Deployer keys live only in the local
  Hardhat `.env` (git-ignored) used for the one-time Sepolia deploy.
- If the RPC provider offers "require secret for all requests", **leave it off** for the
  browser key — secret-based auth triggers CORS failures from browsers by design
  (provider refuses to emit CORS headers when an auth header/secret is present).
  Source: MetaMask/Infura CORS notes — https://support.metamask.io/develop/building-with-infura/general-knowledge/cors
  and https://support.metamask.io/develop/building-with-infura/general-knowledge/cors-infura-api.

### 5.4 Custom domain (optional)

Project → Settings → Domains → add `example.com` / `app.example.com`, follow DNS prompts.
No code or `vercel.json` change needed for a static SPA. (HTTPS is automatic.)

### 5.5 `eth_getLogs` from a browser on Vercel — the real gotchas (not CORS per se)

Plain JSON-RPC `POST` (Content-Type `application/json`, no auth header) is a CORS-simple
request and Infura/Alchemy do return CORS headers for key-in-URL usage — so reads
**work** from `*.vercel.app`. What actually breaks demos:

1. **Secret-auth → CORS failure.** As §5.3 notes, enabling API-secret enforcement makes
   the provider withhold CORS headers → browser quarantines the response. Fix: browser key
   = key-only auth + Origin/Contract-address **allowlists** (see
   https://docs.infura.io/dashboard/how-to/secure-an-api/use-an-allowlist/).
2. **Range/result caps on `eth_getLogs`.** Infura: max 10,000 results + 10 s query budget
   (`-32005` `query returned more than 10000 results` / `query timeout exceeded`);
   Alchemy: 10-block free-tier windows / 2K-block uncapped windows / 150 MB cap depending
   on plan and page. A "load entire complaint history from genesis" scan will fail on a
   busy/long chain. The app already mitigates this with `VITE_DEPLOYMENT_BLOCK` (scan only
   from the deployment block) — keep that, chunk ranges (~2,000 blocks), and always filter
   by contract address + event topic.
   Sources: https://docs.infura.io/reference/ethereum/json-rpc-methods/eth_getlogs/,
   https://docs.alchemy.com/reference/eth-getlogs,
   https://support.metamask.io/develop/building-with-infura/general-knowledge/cors (block-range fetching guide).
3. **Rate limits.** Free-tier RPC quotas (requests/day, credits/sec) are per-account, so a
   whole seminar room hammering one key can 429. Mitigations: deployment-block-bounded
   queries, no polling loops faster than ~15 s, and one fallback RPC URL documented for
   the demo.

---

## 6. Remix fallback — confirmation (independent of the frontend choice)

Remix IDE (https://remix.ethereum.org) remains a valid **contract-deploy fallback** that
is fully decoupled from whether the frontend is Vite or Next.js:

- Workflow: paste contract → Solidity Compiler tab (match `pragma`, e.g. `^0.8.20`) →
  Deploy & Run → Environment **"Injected Provider – MetaMask"** (a.k.a. "Browser Extension"
  in current Remix) → connect wallet on Sepolia → Deploy → confirm in MetaMask → copy the
  deployed address into `VITE_CONTRACT_ADDRESS`.
  Sources: https://remix-ide.readthedocs.io/en/latest/create_deploy.html,
  https://remix-ide.readthedocs.io/en/latest/run.html,
  https://www.blog.blockscout.com/deploy-and-verify-your-contract-using-remix-and-blockscout.
- Why it is fallback-safe: it needs only a browser + MetaMask + Sepolia ETH. No Node,
  no Hardhat, no repo toolchain, no Vercel involvement. If the Hardhat deploy path breaks
  on Windows the night before the demo, Remix still lands a contract address the (already
  deployed, env-driven) Vite frontend can point at.
- Caveat: double-check the network actually selected in MetaMask's top-right selector
  before deploying (network-toggle UI quirks have misled users into deploying to the wrong
  chain; the fix is selecting via the network selector so `chainChanged` fires).
  No frontend change is needed whichever deploy path produced the address.

---

## Appendix — Verdict + copy-paste settings

**(a) Recommendation: stay on Vite.** A wallet dapp has no SSR/SEO/server-route need;
Next.js would convert every component into a guarded `'use client'` island, add hydration
risk, slow the build, and burn ~half the remaining schedule for zero demo gain. The only
sane Next.js mode here (static export) is Vite-with-extra-steps under extra constraints.

**(b) Exact Vercel settings (Vite):** Framework Preset `Vite` (auto) · Build Command
`npm run build` · Output Directory `dist` · Install `npm install` · Node `24.x`
(`engines.node` or dashboard) · `vercel.json` = SPA rewrite only (`/(.*)` → `/index.html`) ·
Env: `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID=11155111`, `VITE_DEPLOYMENT_BLOCK`,
`VITE_RPC_URL` set per-environment in dashboard, redeploy after edits.

**(c) 12-item Windows checklist:** §4 items 1–12 (shell version → `&&` discipline →
`cross-env` → `/` paths → LF `.gitattributes` → exact-case imports/`git mv` →
`engines`+lockfile → no `NODE_OPTIONS` hacks → Node 24 parity → long paths + shallow
OneDrive-free checkout → two-terminal Hardhat+Vite loop → Windows build + Linux CI gate).

**(d) Case pitfalls that break the Linux build from Windows:** importing with wrong case
(`./App` vs `app.jsx`); renaming case-only via Explorer instead of two-step `git mv`;
two same-name-different-case paths merged silently on NTFS but distinct (build-breaking)
on Linux; flipping `core.ignorecase` to `false` on a case-insensitive disk; `.gitattributes`
patterns whose case doesn't match the file's real extension. Full detail + sources in §4
items 5–6.
