# Storage research: Storacha for the complaint dapp

**Date:** 2026-12-06 · **Repo:** `casestudy_cca` · **Stack:** React + Vite + ethers v6, Sepolia.
**Current state:** only `keccak256(complaintText)` (bytes32) goes on-chain; full text lives in the browser's `localStorage`.
**Question asked:** should we use Storacha for off-chain storage?
**Bottom line up front:** **Do not use Storacha.** As of Dec 2026 its upload endpoints do not resolve, its domains redirect to a different paid product (Fil One), and its gateways redirect to a throttled public gateway. It is a demo-killing dependency. Details below.

---

## 1. What Storacha is today (Dec 2026)

**Lineage.** Storacha is the rebrand/successor of `web3.storage` / `w3up` (Protocol Labs): content-addressed IPFS + Filecoin "hot storage" with UCAN capability auth, Spaces (DID namespaces), CIDs, and gateway retrieval.
- Sources: https://github.com/storacha/upload-service, https://www.npmjs.com/package/@storacha/client, https://filecoin.io/blog/introducing-storacha---the-future-of-hot-decentralized-data

**What changed — verified by direct fetch on 2026-12-06:**
| Check | Result |
|---|---|
| `https://storacha.network/` | **301 → `https://fil.one/`** (blocked-redirect chain observed; `fil.one` → `https://www.filone.com/`) |
| `https://console.storacha.network/` | **DNS `ENOTFOUND`** — dashboard unreachable |
| `https://up.storacha.network/` (the upload API the JS client and CLI talk to) | **DNS `ENOTFOUND`** — upload path unreachable |
| `https://storacha.link/ipfs/<cid>` | **301 → `https://dweb.link/ipfs/<cid>`** (Protocol Labs public gateway, not Storacha infra) |
| `https://w3s.link/ipfs/<cid>` (legacy gateway) | **301 → `https://dweb.link/ipfs/<cid>`** |
| `https://dweb.link/ipfs/<cid>` test fetch | **HTTP 429** (public-gateway rate limiting — itself a reliability datapoint) |
| `npm @storacha/client` | latest **2.1.4, published ~6 months ago** (≈ mid-2026) — maintenance appears stalled |
| `filone.com` product | **S3-compatible object storage**: $5.99/TB/mo, $5.99 monthly minimum, no egress/API fees (subject to "reasonable use"), 1 TB free for 30 days, **no public buckets** (sharing via presigned URLs only) |

**Interpretation.** The Storacha team/product has pivoted to **Fil One** (`filone.com`, S3 API, paid, no public buckets — the opposite of the old free public-IPFS product). The old UCAN/IPFS upload service looks retired or at least unreachable. A competitor blog (Octopin, May 2026) claims Storacha announced shutdown of the `w3s.link` public gateway on 2026-05-31 and urges migration (https://octopin.app/blog/storacha-migration-playbook) — **UNVERIFIED single source** (vendor blog selling its own alternative), but it is *consistent* with everything directly observed above (dead endpoints, gateway redirects, stalled npm releases, domain redirect to Fil One).

**Status / pricing / free tier:** there is no longer a meaningful "Storacha free tier" to evaluate. The live product at the old domains' redirect target is Fil One: paid from day one after a 30-day trial, $5.99 minimum. **Do not budget around a free Storacha tier.** (Historical note only: web3.storage-era free allowances such as ~5 GiB are obsolete and must not be cited in the report.)

**Is it maintained / production-usable? No — not for this project.** Unresolvable API + console, ~6-month-stale client, gateway reduced to a redirect, team focused on a different product. Even if the DNS failures were somehow environment-specific (flagged as a residual uncertainty), the convergent evidence makes building a 2-day demo on it unjustifiable.

---

## 2. Browser integration (for the record — how it *used to* work)

Package: **`@storacha/client`** (successor of `@web3-storage/w3up-client`; old import paths in 2025 tutorials using `@web3-storage/w3up-client` are outdated).

```bash
npm i @storacha/client   # requires modern browser or Node 18+
```

```js
import * as Client from '@storacha/client'

const client = await Client.create()          // agent key generated, persisted to IndexedDB in browser
await client.login('you@example.com')         // device flow: verification email -> claim delegations
const space = await client.createSpace('complaints')
await client.setCurrentSpace(space.did())

const cid = await client.uploadFile(new Blob(['complaint text']))   // or uploadDirectory([...File])
console.log(`https://storacha.link/ipfs/${cid}/...`)
```

(Source: https://www.npmjs.com/package/@storacha/client and https://github.com/storacha/upload-service#js-client.)

- **Retrieval:** `https://<cid>.ipfs.storacha.link` or `https://storacha.link/ipfs/<cid>` — both now redirect to `dweb.link` (observed).
- **CORS:** uploads go to `up.storacha.network` via UCAN-signed requests; browser uploads from the official console worked, so CORS was permitted for the first-party flow. Third-party/delegated browser flows need a backend issuer (see §3). **UNVERIFIED** whether any special Vite dev-server CORS config was needed — no primary-source evidence found either way.
- **Bundle size:** expected to be large (libp2p-adjacent deps: `ucanto`, multiformats, CAR tooling). **UNVERIFIED — no measured figure found;** do not quote a KB number. Treat as "heavy for a Vite demo bundle" and measure with `vite-bundle-visualizer` if ever reconsidered.
- **Node polyfills under Vite:** **UNVERIFIED.** The client is browser-first (IndexedDB store is the default in browsers; `ClientFactoryOptions.store` also offers memory/conf drivers), so polyfills *should* be unnecessary, but no primary source confirms a clean Vite 5 build. Given §1, do not spend time verifying this.

---

## 3. Auth model — why per-user upload doesn't fit a classroom demo

Two modes (sources: CLI README https://github.com/storacha/upload-service/blob/main/packages/cli/README.md, delegation guide https://medium.com/@storacha/spicing-up-access-a-saucy-guide-to-storacha-delegations-%EF%B8%8F-afda976f99f8, UCAN Upload Wall walkthrough https://medium.com/@fyattani/building-a-decentralized-file-upload-service-with-storacha-ucans-b3ce05a60f32):

1. **Per-user login (email device flow).** `client.login(email)` → user clicks a verification link → agent claims delegations. Every student would need to do this on the demo machine / their own inbox. Unacceptable friction for a live seminar demo; also currently broken since the service endpoints don't resolve.
2. **Delegated upload (the "correct" pattern).** One pre-created Space; a **backend** holds the agent private key + UCAN proof (`STORACHA_PRIVATE_KEY`, `STORACHA_PROOF`, `SPACE_DID` in server `.env`) and issues short-lived, scope-limited delegations (`space/blob/add`, `upload/add`, …) to each browser agent's DID. Browser uploads directly with `uploadFile`/`uploadDirectory` — no email login.

**What must never ship to the browser:** the agent **private key** and any **wide-scope proof/delegation** (e.g. `space/*`). The delegated pattern *requires a backend* (even a tiny Express server, per the Upload Wall tutorial) — which this project does not have (pure React+Vite frontend + Sepolia contract). Standing up a backend just to mint UCANs inside a <2-day window, against a dead service, is all cost and no benefit.

---

## 4. Privacy reality — be blunt

The official docs warn verbatim (npm + CLI README):

> ⚠️❗ **Public Data** 🌎: All data uploaded to Storacha is available to anyone who requests it using the correct CID. Do not store any private or sensitive information in an unencrypted form using Storacha.
> ⚠️❗ **Permanent Data** ♾️: Removing files from Storacha will remove them from the file listing for your account, but that doesn't prevent nodes on the decentralized storage network from retaining copies of the data indefinitely.

Consequences for complaint text / evidence photos:
- **Anyone with the CID can fetch the bytes** from any gateway. CIDs are not secrets; they leak via gateway logs, the console listing, Git history, screen-shares of the demo, and the Sepolia transaction/record if you store the CID on-chain or next to the hash.
- **Deletion is a fiction.** `rm` only removes your listing; replicas persist. A student complaint containing names, phone numbers, hostel details, or photos of people **must never** go up unencrypted — and a college seminar demo with real-looking complaints makes accidental PII exposure likely.
- **Encryption is mandatory if text/leaves the browser**, e.g. AES-GCM via `@noble/ciphers` (`gcm(key, nonce).encrypt(bytes)`, 12-byte nonce, 32-byte key — https://github.com/paulmillr/noble-ciphers) or the WebCrypto API. But then:
  - **Who holds the key?** If the key lives in the same `localStorage`/record as the CID, encryption is theater. If it lives only in the student's browser, cross-device "track my complaint" breaks and key loss = data loss. If it's in the URL fragment (`#key=…`, never sent to servers), sharing/bookmarking becomes fragile and any link leak = full disclosure.
  - Either way, "student can track" now depends on key custody that a 2-day demo cannot do properly. **Blunt version: encrypting properly destroys the simplicity story; skipping encryption creates a privacy incident story. Both are worse than keeping text local.**

---

## 5. Reliability / retrievability

- **Pinning:** Storacha pinned to its own infra + Filecoin deals. With the service unreachable, there is no one to promise persistence for *new* uploads. Old CIDs still resolve *only* insofar as bytes survive on the public network via `dweb.link`.
- **Gateway speed:** public-gateway retrieval is best-effort. Our test fetch to `dweb.link` returned **429** — expect throttling/cold-CID latency (seconds to tens of seconds, occasionally failing) during a live demo. Never gate demo success on a gateway round-trip.
- **Disappearance risk:** unpinned or GC'd bytes become unresolvable with no error message a presenter can explain away. `rm`/expiry semantics only ever removed listings, never replicas — and now even the listing UI is gone.
- **If the service is down during the demo:** every upload spinner hangs on `up.storacha.network`, email logins never arrive, and there is no status page for the legacy service to cite. Total demo failure with no fallback except "skip that part."

---

## 6. Alternatives compared (for THIS project: <2 days, live demo, no PII incident)

| Option | Effort | Demo reliability | Privacy | Cost | "Looks impressive" | Failure modes |
|---|---|---|---|---|---|---|
| (a) **localStorage (current)** | Zero (done) | ★★★★★ works offline | ★★★★☆ data stays on machine (but XSS/other tabs can read; no real secrecy) | Free | ★★☆☆☆ ("it's just localStorage" — anticipated examiner question) | Cleared browser profile / different machine loses text; 5–10 MB quota |
| (b) **IndexedDB** | ~1–2 hrs (idb wrapper or tiny hook; larger quota, async) | ★★★★★ works offline | Same as (a), slightly better hygiene (structured records, per-complaint keys) | Free | ★★★☆☆ ("offline-first cache layer" framing + survives more data incl. evidence images) | Same machine-binding; needs small migration from localStorage |
| (c) **Storacha / IPFS plaintext** | High (backend for UCANs + encryption rework) | ★☆☆☆☆ endpoints dead; gateway 429s | ★☆☆☆☆ public, permanent | "Free tier" gone; Fil One is $5.99/mo min | ★★★★☆ while it works ("stored on IPFS/Filecoin") | Upload hangs, login email never arrives, CID 404s mid-demo, PII permanently public |
| (d) **Pinata / Filebase (managed pinning)** | Low–med (API key, simple REST/SDK; demo-able from browser via backend proxy or presigned) | ★★★★☆ reputable infra, dedicated gateways; still network-dependent | ★★☆☆☆ still public IPFS unless private-gateway gating (Filebase: 1 GB free, 500 files; Pinata: 1 GB free — verify current limits, they change) | Free tier suffices for text demo | ★★★★☆ ("pinned to IPFS, gateway-backed") | Key leakage, free-tier bandwidth caps on viral/looped demo fetches, still public data |
| (e) **Encrypted blob on IPFS, key in URL fragment** | Med (AES-GCM + CID flow + fragment handling) | ★★★☆☆ inherits gateway flakiness; crypto is local so encryption step is reliable | ★★★★☆ good *if* keys never touch server/logs; fragile in practice | Free (same infra as c/d) | ★★★★★ ("end-to-end encrypted decentralized storage" — best story) | Key loss = data loss; leaked link = full disclosure; most complex fallback |
| (f) **Hash-only on-chain (current contract)** | Zero | ★★★★★ nothing extra to fail | ★★★★★ nothing stored, nothing leaked | Gas already paid | ★★☆☆☆ invites "where is the data?" | No retrievability at all — the gap all other rows try to fill |

*Free-tier figures for Pinata/Filebase are 2026 web-search results and change often — re-check at implementation time; marked **UNVERIFIED at demo time**.*

---

## 7. Recommendation

**Core demo (the graded path): keep hash-on-chain + move text from localStorage to IndexedDB (or keep localStorage) and say so confidently.** The architecture story writes itself: *"The chain stores a tamper-evident fingerprint; the full text is client-side because complaint bodies with PII don't belong on a public ledger or public IPFS — retrieval is out of scope for the trust demo, and here's the receipt (tx hash + keccak256) that proves integrity."* That turns the anticipated "where is the data?" question into a privacy-design answer.

**Optional "evidence attachment" feature — scope it so it cannot sink the demo:**
1. Make it **additive-only**: complaint submission + tracking works with zero network storage; attachments are a bonus chip/badge.
2. Store attachments **locally (IndexedDB)** by default; show CID-style `keccak256` receipt for the file too.
3. If (and only if) time remains, add an **opt-in "pin encrypted copy"** path: AES-GCM encrypt in-browser → upload ciphertext to Pinata/Filebase free tier → keep CID + `#key` fragment handling strictly best-effort with a **visible fallback** ("gateway unreachable — local copy shown").
4. **Do not put Storacha anywhere in this flow** — not even as a fallback. Its endpoints are dead and its brand now points at an incompatible paid S3 product.

**If an examiner explicitly asks "why not Storacha/IPFS for the text?":** answer with §4 + §5 in one sentence — *"Public-by-design, permanent-by-design storage is the wrong place for complaints with personal details, and the Storacha upload service is unreachable as of Dec 2026 with its domains redirected to the Fil One S3 product."*

---

## 8. If Storacha were used anyway (not recommended — recorded for completeness)

1. **Pre-demo setup:** `npm i -g @storacha/cli` → `storacha login <demo-email>` → `storacha space create complaints` → `storacha delegation create <BACKEND_AGENT_DID> --can space/blob/add --can upload/add --base64` → backend `.env` holds `PRIVATE_KEY`, `PROOF`, `SPACE_DID`; browser mints agent DID, fetches short-lived delegation, `uploadFile()`/`uploadDirectory()`. (Per https://medium.com/@fyattani/building-a-decentralized-file-upload-service-with-storacha-ucans-b3ce05a60f32.)
2. **Test before demo day:** fresh profile → upload 1 KB text → resolve via **two** gateways (`storacha.link`, `w3s.link` — now both redirect to `dweb.link`) + `cid.contact`; time the cold fetch; screenshot the console listing as a static fallback slide.
3. **Fallback (mandatory):** wrap every upload in a timeout (~8 s) → on failure, persist to IndexedDB and show the local receipt with a "network pinning unavailable" note; never block complaint submission or status tracking on upload success. Pre-generate one "golden" CID + screenshots so the IPFS story can be told with zero network.

---

## Decision table

| Option | Verdict | One-line reasoning |
|---|---|---|
| localStorage (current) | **Use now** | Zero effort, never fails live; adequate for a fingerprint-on-chain demo |
| IndexedDB | **Use now** (small upgrade) | Same reliability, bigger quota + cleaner records for text and image evidence |
| Storacha / IPFS plaintext | **Do not use** | Upload endpoints unresolvable, product pivoted to paid Fil One, data would be public and permanent |
| Pinata / Filebase | **Optional bonus only** | Viable for an "evidence pin" stretch goal with free tier; keep behind a non-blocking fallback |
| Encrypted blob on IPFS, key in URL | **Optional bonus only** | Best story ("E2E-encrypted decentralized evidence") but most complexity; only if core demo is already solid |
| Hash-only on-chain | **Use now** | Keep as the trust anchor; frame absence of on-chain text as a privacy feature, not a gap |

---

### Sources (primary first)
- `@storacha/client` API (create/login/space/upload): https://www.npmjs.com/package/@storacha/client
- `upload-service` repo (console/CLI/JS client usage, service URLs `console./up.storacha.network`): https://github.com/storacha/upload-service
- CLI reference (login, space, delegation, env vars, public/permanent-data warnings): https://github.com/storacha/upload-service/blob/main/packages/cli/README.md
- Delegation pattern (backend-issued UCANs, browser flow): https://medium.com/@storacha/spicing-up-access-a-saucy-guide-to-storacha-delegations-%EF%B8%8F-afda976f99f8
- End-to-end backend+frontend example: https://medium.com/@fyattani/building-a-decentralized-file-upload-service-with-storacha-ucans-b3ce05a60f32
- Fil One product/pricing (redirect target of storacha.network): https://www.filone.com/ and https://docs.filone.com/
- Gateway-shutdown claim (**UNVERIFIED**, single vendor-blog source): https://octopin.app/blog/storacha-migration-playbook
- `@noble/ciphers` AES-GCM usage: https://github.com/paulmillr/noble-ciphers
- Direct endpoint probes by the researcher on 2026-12-06 (storacha.network 301→fil.one; console/up DNS ENOTFOUND; storacha.link + w3s.link 301→dweb.link; dweb.link 429) — reproducible via `curl -sIL` on the URLs above.
- **UNVERIFIED** (no primary source found; do not cite as fact): exact Storacha free-tier GB limits at shutdown; `@storacha/client` bundle size and Vite polyfill requirements; whether `up.storacha.network` outage is permanent vs. transient (convergent evidence says retired, but only the Storacha team could confirm and their site now sells Fil One).
