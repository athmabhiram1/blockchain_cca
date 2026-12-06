# 07 — Feature Expansion: What to Add, What to Cut (Demo in <2 Days)

> RESEARCH ONLY — no product code changed. Repo root: `casestudy_cca`.
> Audience: security/blockchain architect evaluator; cash prize for top 2.
> Core (frozen): `submitComplaint(bytes32)`, `updateStatus`, `closeComplaint`, `getComplaint`; on-chain status + `ComplaintSubmitted`/`StatusUpdated` events; `STAFF_ROLE` via OZ AccessControl; React+Vite+Ethers v6; Sepolia; fictional data only, text in same-browser `localStorage`, hash+status on-chain.
> Rule for this doc: **every addition must (a) reinforce transparency/security story, (b) ship reliably in <2 days with AI agents, (c) make the live demo visibly better.** Anything half-built loses to a smaller polished core.

## TL;DR — ranked shortlist (top 6 to build beyond core)

| Rank | Feature | Why it wins | Exact UI surface added | Contract change? |
|---|---|---|---|---|
| 1 | **Status timeline as hero** (§4) | This *is* the transparency story; judges remember one visual | `Track → Case timeline`: vertical Pending→UnderReview→Resolved→Closed rail, each node with block time, actor `0x…`, tx hash → Sepolia Etherscan, `removed:false` filtering, "history unavailable — showing current status" fallback | No |
| 2 | **Search + filter dashboard** (§5) | Turns N cases into a system; proves event-sourcing works | `Staff → All cases` table: search by ID, filter by status/category/reporter, client-side from `queryFilter` + `getComplaint` loop paginated by `totalComplaints`; deep link `?id=7` loads Track | No (faster if category indexed — see §1) |
| 3 | **Stats / analytics strip** (§6) | Mirrors DARPG weekly-review pattern; 10 lines of code, big slide | `Staff → Overview` cards: counts by status, counts by category, avg `Resolved-Pending` hours, "aging >48h (demo threshold)" list; computed purely from events + `getBlock` timestamps | No |
| 4 | **Role admin panel** (§7) | Proves you understand AccessControl, not just `onlyOwner` | `Admin` tab (admin wallet only): `grantRole`/`revokeRole(STAFF_ROLE)` form + live `RoleGranted`/`RoleRevoked` feed via `queryFilter`; `hasRole` badges | No (uses existing OZ events) |
| 5 | **Case-ID UX + receipt/print** (§8 + §13) | Judge takeaway; zero chain risk | Copy-ID button, QR code of `https://<app>?id=<id>`, Etherscan address/tx links, `Print receipt` (print-CSS: ID, hash, status, timeline) + `Export CSV` of case list | No |
| 6 | **Category (on-chain enum) + resolution note (event-only)** (§1 + §3) | Grounds demo in UGC/CPGRAMS workflow language; makes closure credible without expensive storage | `Submit`: category dropdown (Academic / Hostel / Facility / Fees-Admin / Other); `Staff`: required note field on Resolve/Close ("disposal text"), rendered under timeline as "staff note (off-chain text, hash-anchored)" | **Yes — minimal** (see §Contract changes) |

**Explicitly do not build** (see §Do-not-build): on-chain SLA/escalation enforcement, email/push notifications, anonymity/ZK, upvoting/duplicate-merge, Storacha/IPFS file pinning, multisig implementation, dark mode as a project, on-chain history arrays / factory / proxy.

---

## Grounding: how real grievance systems actually work

This section exists so every feature below can answer "which real system does this mirror?"

- **UGC e-Samadhan** is the single-window pattern for this exact domain: web + email + toll-free `1800-111-656` (ragging separate), **docket/Grievance-ID per filing, role-based access, trackable status, weekly review by bureau head/secretary/chairman**, time limits of **20 working days (students), 15 (teaching/non-teaching), 20 (HEIs)** on the live About page, with reminders/escalation to non-responding HEIs. Students are expected to approach the institution first. Sources: https://samadhaan.ugc.ac.in/ ; https://samadhaan.ugc.ac.in/Pages/AboutUs ; https://www.adda247.com/teaching-jobs-exam/ugc-e-samadhan-portal/ ; full framing in `04-compliance.md` §4.
- **CPGRAMS (pgportal.gov.in)** is the central-government pattern evaluators know: omni-channel intake, **unique registration number, auto-routing to Ministry/Dept, 21-day disposal** (reduced from 30 per Aug-2024 DARPG guidelines; interim reply if more time needed; **3-day priority** class), **reasoned disposal text, feedback call centre, one appeal to Nodal Appellate Authority within 30 days**, AI validation against fake/transfer closures, explicit exclusions (RTI, sub judice, religious, service/disciplinary). Sources: https://pgportal.gov.in/Home/Faq ; DARPG comprehensive guidelines PDF via https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY3MHJpZXZhbmNlc0cGRm ; https://www.pib.gov.in/PressReleasePage.aspx?PRID=2088830 ; https://aisewak.com/blog/grievance-reference-number-status-calls .
- **UGC Regulations 2023** define *grievance* as a **closed list of 18 heads** (admission, prospectus, fees, scholarships, exams, amenities, evaluation, refunds, discrimination, harassment non-penal, etc.), a **two-tier redress** (SGRC: Professor chair + 4 senior faculty + 1 student invitee, report preferably in **15 working days**; Ombudsperson appeal in **15 days**, disposal in **30 days**), and non-compliance teeth (grants/affiliation). The demo implements none of this procedure — it only logs identifiers. Source: https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf ; summary in `04-compliance.md` §1.
- **What makes closure credible in real systems is never a status flip.** CPGRAMS teaches: *registration number + routed queue + reasoned disposal text + feedback/appeal + closure-quality checks*. UGC teaches: *hearing → recommendations → competent-authority decision → reasoned order → appeal window*. A bare `Resolved→Closed` enum proves none of that — hence the resolution-note requirement in §3.
- **Privacy law treats this design as identifying.** DPDP Act 2023 personal data = "any data about an individual identifiable by or in relation to such data" (s.2(t)); substantive duties (notice, consent, safeguards, breach notice s.8(6), erasure s.12) phase in **~13 May 2027** per G.S.R. 843(E)/846(E). EDPB Guidelines 02/2025 v2 §§52/104–105: salted/keyed hashes are still personal data; unsalted hashes are **insufficient for confidentiality on a public chain**; "it is not advisable to register personal data in [clear/encrypted/hashed] forms on a blockchain — store off-chain instead." Wallet address = pseudonymous identifier, not anonymity. Sources: https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf ; https://www.edpb.europa.eu/documents/guideline/guidelines-022025-on-processing-of-personal-data-through-blockchain_en ; full analysis in `04-compliance.md` §§2–3.

Design rule derived from the above: **mirror workflow affordances (IDs, tracking, routing, reasons, escalation display, appeal stub) and explicitly stub out what you don't implement (hearings, orders, Nodal/Board integration, SLA clocks).** Never borrow authority (logos, toll-free numbers, docket formats suggesting filing has effect).

---

## Feature-by-feature evaluation (all 15 requested)

Legend: **Effort** S = hours, M = ~half-day, L = day+ or demo-risky. **Demo value** H/M/L. **Risk** = what breaks live.

### 1. Complaint metadata: category / severity / priority / department

**Real-system grounding.** UGC Regs define 18 grievance heads (admission, fees, exams, amenities, evaluation, discrimination, etc. — https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf); e-Samadhan intake asks the filer to **select a category** (https://www.abvsu.ac.in/ugc-e-samadhan); CPGRAMS auto-routes by category/ministry. Categories are therefore *expected* by any evaluator; severity/priority triage is staff-side in real systems, not filer-asserted.

| Dimension | Assessment |
|---|---|
| On-chain enum vs off-chain field | **Category → on-chain enum (INCLUDE).** One `uint8`-packed enum costs ~1 extra SSTORE slot on submit only, enables `indexed` filtering in `ComplaintSubmitted`, survives cross-device (localStorage does not sync), and is trivially auditable. **Severity/priority/department → off-chain only (DEFER/CUT from chain).** Severity is subjective, changes over time, and filer-asserted severity invites gaming; department is a routing view derivable from category via a frontend map. Putting all four on-chain bloats the struct and invites "who decides severity and where is the appeal?" questions you cannot answer in 5 minutes. |
| Effort | S (1 enum + 1 event param + dropdown + filter chips) |
| Demo value | H — filters and stats become meaningful; "show me all Hostel cases" is a 5-second judge wow |
| Risk | Low — additive only; keep `Other` as default so old test vectors still pass |
| Contract change? | **Yes, minimal:** `enum Category { Academic, Hostel, Facility, FeesAdmin, Other }`, add `Category category` to struct + `submitComplaint(bytes32, Category)` + `indexed Category` in `ComplaintSubmitted`. Keep values ≤5 so UI stays a single row of chips. |
| Verdict | **INCLUDE category on-chain; keep severity/department as off-chain staff labels (localStorage/IndexedDB) if time permits, else CUT.** |

Suggested enum (maps to UGC heads loosely, demo-legible): `Academic` (exams/evaluation/classes), `Hostel` (accommodation/amenities per UGC entitlement guidelines — https://www.ugc.gov.in/pdfnews/4336926_studentsentitlementguidelines.pdf), `Facility` (library/canteen/Wi-Fi/infra), `FeesAdmin` (fees/scholarship/documents), `Other`.

### 2. Evidence attachments: file upload, hash on-chain, file in Storacha/IPFS/localStorage/IndexedDB

**Real-system grounding.** CPGRAMS intake explicitly invites **"upload any supporting documents"** alongside the description (https://thelogicalindian.com/facing-issues-with-government-services-cpgrams-solved-over-1-lakh-complaints-last-month-heres-how-you-can-use-it/). Evidence is therefore credible — but in real systems it lives in a **deletable, access-controlled store**, not permanently on a public ledger.

| Dimension | Assessment |
|---|---|
| Options | (a) **IndexedDB local-only + composite hash (RECOMMENDED for demo).** Optional image/PDF ≤2 MB stored in IndexedDB (not localStorage — localStorage is ~5 MB sync string-only per origin; IndexedDB is quota-based, up to large share of disk — https://signaldb.js.org/browser-storage/ ; https://we.inc/guides/indexeddb-vs-localstorage ; https://dev.to/tene/localstorage-vs-indexeddb-javascript-guide-storage-limits-best-practices-fl5). Compute `evidenceHash = keccak256(fileBytes)`, then `contentHash = keccak256(abi.encode(textHash, evidenceHash))` or simply display both hashes; store only the single composite on-chain → **no struct growth**. Plaintext never leaves the browser; hash-verify on every Track render. (b) **Storacha/IPFS pinning (CUT for <2 days).** CID = hash of bytes (https://github.com/storacha/upload-service), retrievable via `https://<cid>.ipfs.*` gateways — elegant in theory, but needs API keys, network dependency, gateway reliability, permanent-public-copy privacy problem, and migration churn (Storacha sunset/migration playbooks circulating — https://octopin.app/blog/storacha-migration-playbook). One failed pin on demo day = dead feature on stage. (c) **localStorage for files (CUT).** 5 MB cap + sync API + `QuotaExceededError`/private-mode failures (https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API) = crash vector for a 3 MB phone photo. |
| Privacy | Any file whose hash is on-chain + file publicly pinned = **permanent public evidence** with no erasure (DPDP s.12 / GDPR Art.17 cannot be honoured — see `04-compliance.md` §3; EDPB §§104–105). Even local-only: warn that the *hash* is permanent and confirmable. Synthetic images only (e.g., drawn diagram, not a real hostel photo with people). |
| Reliability | IndexedDB path works offline, no keys, no gateway. Cap size, type-allowlist (`png/jpg/pdf`), show "stored in this browser only — judges on another laptop won't see the image, but will see its hash" — honest and demo-safe. |
| Effort | S for local-only (file input + IndexedDB helper + hash display); M–L for Storacha (auth, UCAN, gateway fallback, error states) |
| Demo value | M — nice ("photo of broken tap, hash-anchored"), but judges grade access-control + audit trail, not media |
| Risk | Local-only: low. IPFS: **high** (keys, network, permanence, privacy Q&A trap) |
| Contract change? | **No** if composite-hash design (preferred). If a separate `evidenceHash` field is wanted, that's +1 `bytes32` — still small, but unnecessary; prefer no change. |
| Verdict | **INCLUDE local-only optional attachment (IndexedDB, ≤2 MB, hash-shown) if the core + timeline + dashboard are already green. CUT Storacha/IPFS pinning entirely; name it as future work with the EDPB citation.** |

### 3. Resolution notes / staff comments

**Real-system grounding.** CPGRAMS closure requires **reasoned disposal text** (DARPG circular: no "does not pertain" one-liners; appeal only after disposal — https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY3MHJpZXZhbmNlc0cGRm); UGC requires a **reasoned written order** (Regs 2023). A status flip with no reason is exactly what DARPG's AI closure-quality checks flag as "fake closure."

| Dimension | Assessment |
|---|---|
| On-chain vs off-chain | **Event-only + off-chain text (INCLUDE).** Storing `string` in contract storage is the most expensive option (~20k gas per new slot, unbounded growth, permanent PII risk) for a read path events already serve. Emitting the note in an event (`RemarkAdded(id, author, noteHash, noteText?)` or a `reason` string inside `StatusUpdated`) costs LOG gas (~375 gas/topic + 8 gas/byte) and keeps the chain read (`getComplaint`) small. Keep plaintext mirrored in IndexedDB for fast render; hash-verify against `noteHash`. Never claim the note is confidential — it is public either way. |
| Effort | S (one event + one staff-only `addRemark` or `reason` param on resolve/close + timeline row) |
| Demo value | **H** — turns "staff clicked a button" into "staff gave a reason," which is the single cheapest credibility upgrade; directly answers "Closed means what?" |
| Risk | Low if note is required only on Resolve/Close (frontend-enforced, contract-optional) rather than consensus-critical. Do NOT make empty-note revert on every transition or the demo stalls on a forgotten field. |
| Contract change? | **Yes, minimal (pick ONE):** Option A (preferred, smallest diff): `event RemarkAdded(uint256 indexed id, address indexed author, bytes32 noteHash, string note)` + `function addRemark(uint256 id, bytes32 noteHash, string calldata note) onlyRole(STAFF_ROLE)`. Option B: add `string reason` to `updateStatus`/`closeComplaint` — smaller function count but changes existing signatures and breaks current test vectors; avoid unless rewriting tests anyway. |
| Verdict | **INCLUDE (Option A). Cap note length frontend-side (~500 chars); synthetic text only.** |

### 4. Status timeline / audit trail (already planned) — making it the hero

**Real-system grounding.** e-Samadhan's headline promise is "**enhanced tracking via Unique Grievance ID**" (https://samadhaan.ugc.ac.in/Pages/AboutUs); CPGRAMS's 3-step "register → track → appeal" is the citizen mental model (https://x.com/DARPG_GoI/status/2122274590907134166). The timeline is your equivalent — it must be the first thing a judge photographs.

| Dimension | Assessment |
|---|---|
| How to make it a hero | Vertical rail with 4 fixed nodes (Pending → UnderReview → Resolved → Closed), each showing: status badge, **wall-clock time from `getBlock(blockNumber).timestamp`** (logs carry no timestamps — one extra `eth_getBlockByNumber` per block is standard; see `03-frontend.md` §5 + https://github.com/ethereum/execution-apis/issues/295), actor address (short + copy), tx hash → Etherscan, confirmation depth. Merge `ComplaintSubmitted` + `StatusUpdated` filtered by indexed `id`, sort by `(blockNumber, logIndex)`, drop `removed:true` (reorged) logs. Live-subscribe via `contract.on("StatusUpdated")` for the "watch it append" moment. Fallback: if `queryFilter` fails (rate-limit `-32005`, truncation — Alchemy Free ~10 blocks/req per https://www.alchemy.com/docs/reference/eth-getlogs ; Infura 10k-result/10s caps per https://docs.infura.io/reference/ethereum/json-rpc-methods/eth_getlogs), show current `getComplaint` status + amber "history unavailable — Retry" (never blank). Bound all queries from `VITE_DEPLOY_BLOCK`; chunk (see `03-frontend.md` §4). |
| Effort | S (frontend only; pattern already specced in `03-frontend.md` §§4–5) |
| Demo value | **H — highest of all 15.** Do this before anything else. |
| Risk | Low if fallback path tested (airplane-mode rehearsal: block RPC, confirm graceful degradation). High if timeline is the *only* read path with no `getComplaint` fallback — always keep both. |
| Contract change? | No. (Optional: index `oldStatus`/`newStatus` + `updatedBy` in `StatusUpdated` per `02-contract-architecture.md` §5 — already recommended, zero risk.) |
| Verdict | **INCLUDE first. Seed complaint #1 so the rail is never empty; rehearse the "refresh and it appends" beat.** |

### 5. Search & filter dashboard

**Real-system grounding.** Both e-Samadhan (role-based access, bureau-head review queues) and CPGRAMS (auto-routing, ministry queues, escalation lists) are fundamentally **queue-management** systems. A staff table with filters mirrors that; a bare per-ID lookup does not.

| Dimension | Assessment |
|---|---|
| Client-side vs event-sourced | **Client-side index built from events (INCLUDE).** No subgraph, no backend: `totalComplaints` loop (`getComplaint(0..N-1)`, N small on demo day) + `queryFilter(ComplaintSubmitted, deployBlock, latest)` chunked, cached in memory + `localStorage` with "stale · Retry" badge. Filters: ID exact, status, category (needs §1 on-chain or falls back to local tags), reporter substring. Sort by `createdAt`/`updatedAt` desc. This is honest event-sourcing at demo scale; do not claim scalability — Alchemy/Infura `eth_getLogs` limits (above) mean a production system would need an indexer (see https://ethereum.org/developers/docs/data-and-analytics/). |
| Effort | S–M (table + filter state + chunked fetch already specced in `03-frontend.md` §4) |
| Demo value | H — "staff dashboard with all cases" is explicitly in the demo script 3:30 beat |
| Risk | Medium if untested against >50 cases (pagination needed); keep page size 20, test with 30 seeded cases on localhost |
| Contract change? | No (additive `totalComplaints` view already recommended in `02-contract-architecture.md` §10 — include it; category indexing helps but filters work without it) |
| Verdict | **INCLUDE. Deep-linkable (`?id=7`), empty-state ("no cases match — clear filters"), skeleton rows while loading.** |

### 6. Stats / analytics: counts by status/category, average resolution time, aging cases

**Real-system grounding.** DARPG/CPGRAMS publish disposal counts and average timelines with weekly bureau-head review and escalation of non-responders (https://www.pib.gov.in/PressReleasePage.aspx?PRID=2088830); e-Samadhan About promises monitoring + reminders. Judges expect at least counts; averages prove you can compute from timestamps.

| Dimension | Assessment |
|---|---|
| What to compute | Pure frontend from already-fetched events/structs: `count(status)`, `count(category)`, `avg(ResolvedAt − SubmittedAt)` over closed/resolved (block timestamps, display "≈ hours, block-time approximate"), `aging = now − updatedAt` list sorted desc with a **clearly-labeled demo threshold** (e.g., ">48h needs attention (demo threshold — not a UGC/CPGRAMS SLA)"). Never label it "SLA breach" — see §10. |
| Effort | S (reduce over cached array; one extra `getBlock` batch already needed for timeline) |
| Demo value | H for near-zero cost — 4 cards + 1 aging list fills the Staff Overview and photographs well |
| Risk | Near zero; guard divide-by-zero (no resolved cases → "—") and clock-skew note (block timestamps miner-skewable per SWC-116) |
| Contract change? | No |
| Verdict | **INCLUDE. This is the cheapest "looks like a real system" upgrade.** |

### 7. Role admin panel: grant/revoke `STAFF_ROLE`, `RoleGranted`/`RoleRevoked` feed

**Real-system grounding.** Real grievance systems have **role-based access with nodal-officer assignment** (e-Samadhan) and ministry routing tables (CPGRAMS). On-chain, OZ `AccessControl` already emits `RoleGranted(role, account, sender)` / `RoleRevoked(role, account, sender)` whenever `grantRole`/`revokeRole`/`renounceRole` fire (https://docs.openzeppelin.com/contracts/5.x/access-control ; https://docs.openzeppelin.com/contracts/5.x/api/access). Surfacing that feed proves "who was staff when" — the staffing half of the audit trail (cf. `02-contract-architecture.md` §2).

| Dimension | Assessment |
|---|---|
| Effort | S (admin-gated tab: address input + Grant/Revoke buttons + `queryFilter(RoleGranted/RoleRevoked)` feed + `hasRole` badges; write path needs admin wallet, read path works wallet-less) |
| Demo value | H for a security architect — shows RBAC done with the standard library, dynamic grant/revoke, least-privilege separation (admin ≠ staff unless both granted) |
| Risk | Low — but gate writes by `hasRole(DEFAULT_ADMIN_ROLE)` *in UI* **and** rely on contract revert; test the revoke-then-act-reverts path live (strong beat: revoke staff, show next `updateStatus` revert, re-grant). Keep admin key separate from staff key in rehearsal. |
| Contract change? | No (OZ events already exist; do NOT add custom role events) |
| Verdict | **INCLUDE. Highest security-story ROI after the timeline.** |

### 8. Case-ID UX: copy button, QR code, shareable deep link, Etherscan link

**Real-system grounding.** The docket/registration number *is* the product in e-Samadhan ("use of Unique Grievance ID makes tracking easier" — https://samadhaan.ugc.ac.in/Pages/AboutUs) and CPGRAMS ("note Complaint ID," "track with registration number"). Frictionless ID sharing is table stakes.

| Dimension | Assessment |
|---|---|
| Pieces | Copy-ID (`navigator.clipboard`, fallback `execCommand`), QR of canonical URL `https://<app>/?id=<id>` (tiny `qrcode.react` dep or inline SVG lib — no backend), `?id=` deep-link router (on load, parse + jump to Track), Etherscan links `https://sepolia.etherscan.io/{tx,address}/…` from broadcast time (show from `tx.hash` before mining per `03-frontend.md` §7), short-hash display `0x1234…abcd`. |
| Effort | S (all frontend, no async chain risk except clipboard permission) |
| Demo value | H — judges photograph QRs; deep links let a judge open a case on their own phone wallet-less |
| Risk | Near zero; QR must encode the *deployed* URL (bake at build; test with phone camera in rehearsal, not on stage first time) |
| Contract change? | No |
| Verdict | **INCLUDE all four. This is pure polish with no chain surface.** |

### 9. Notifications: browser / email / none

**Real-system grounding.** e-Samadhan/CPGRAMS send SMS/email reminders and escalation nudges. Users expect them — but both real systems have **accounts + backends + consent records**. This demo has none of those by design (no backend, synthetic data, DPDP duties not yet in force — `04-compliance.md` §2).

| Dimension | Assessment |
|---|---|
| Browser push | Web Push needs service worker + push subscription + a relay server; delivery is **unreliable across browsers** (iOS/Safari quirks, tag-replacement bugs, reboot loss — https://www.dr-lex.be/info-stuff/web-push.html ; https://stackoverflow.com/questions/79215345/reliability-of-web-push-notifications-in-pwa ; MDN https://developer.mozilla.org/en-US/docs/Web/API/Push_API ; Apple https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers). In <2 days you get a permission prompt that annoys judges and a feature that silently fails on their iPhones. |
| Email/SMS | Needs backend, secrets, PII store, consent/DPDP notice — directly contradicts the "no backend, synthetic only" safety posture. **Do not build.** |
| What to do instead | **In-app only (INCLUDE):** toasts on broadcast/confirm/revert (already in `03-frontend.md` §7), live `contract.on` timeline append, and a "watch this case" toggle that polls `getComplaint` + `queryFilter` while the tab is open and fires a local `new Notification()` *only if permission already granted* — no permission begging on load. Label honestly: "alerts while this tab is open; no email/SMS in this demo." |
| Effort | S for in-app; M–L for real push/email with high failure odds |
| Demo value | M for in-app (confirms the write landed); L-to-negative for push/email (distraction + privacy questions) |
| Risk | Push/email: **high** (permissions, spam, PII). In-app: low. |
| Contract change? | No (any "subscribe" registry on-chain would be spam-able state bloat — CUT) |
| Verdict | **CUT push/email. INCLUDE in-app toasts + tab-open watcher only.** |

### 10. SLA / escalation timers: on-chain vs off-chain — is it worth it?

**Real-system grounding.** The numbers are real: UGC SGRC report preferably in **15 working days**, Ombudsperson disposal in **30 days**; e-Samadhan 15/20-day tiers; CPGRAMS **21-day disposal + 30-day appeal + 3-day priority** (sources above). An evaluator *will* ask "where is the clock?" — the question is whether you answer with a display or with consensus enforcement.

| Dimension | Assessment |
|---|---|
| On-chain enforcement | **CUT — classic trap.** Requires deadline storage per case, `escalate()` callable by someone (who? what does it do — emit only? reassign? slashing with no value at stake is theater), `block.timestamp` as adjudicator (miner-skewable, SWC-116; informational per `02-contract-architecture.md` §6), time-travel tests, and a re-explanation of why `Closed` ≠ redress. Adds audit surface, zero demo payoff, and invites "so the chain forces a professor to act?" — unanswerable. |
| Off-chain display | **INCLUDE as aging badges only.** Reuse §6 aging data: `Pending >48h → "needs attention (demo threshold)"`, `UnderReview >72h → "stale (demo threshold)"`. Prefix every label with *demo*; footnote the real clocks (UGC 15/30, CPGRAMS 21/30+appeal) on the slide so the evaluator sees you know them without claiming them. This mirrors CPGRAMS escalation *display* with none of the consensus risk. |
| Effort | S (display) vs M–L (on-chain + tests) |
| Demo value | M as display; negative as enforcement (looks naive to a security architect) |
| Risk | Display: none. On-chain: **high** (timestamp dependence, escalation-auth design, test burden) |
| Contract change? | Display: no. Enforcement: yes (deadlines, escalate path) — another reason to cut it. |
| Verdict | **CUT on-chain SLA/escalation. INCLUDE off-chain aging badges with honest demo-threshold labels.** |

### 11. Anonymity / pseudonymous reporting

**Real-system grounding.** Real systems authenticate (CPGRAMS accounts, UGC registrations) precisely because redress needs identity + follow-up; anonymous channels (where offered) are *separate, limited* tracks. No serious grievance portal promises on-chain anonymity while storing sender addresses.

| Dimension | Assessment |
|---|---|
| Cheap credible option? | **No — and claiming one is the fastest way to lose the evaluator.** `reporter` is public per struct/event; addresses link all cases from one sender; `keccak256(short text)` is confirmable by dictionary recomputation; EDPB says hashed on-chain data stays personal data and advises against the pattern (sources in Grounding). "Don't display reporter in UI but it's public on-chain" is **security-by-hidden-div** — the explorer shows it in one click, and the evaluator will click. Stealth addresses / ZK / ring signatures are L+ research projects, unauditable in 2 days (the prior research already CUT them — `college-complaint-dapp-research.md` §5). |
| What to do instead | **Honest pseudonymity framing (INCLUDE as copy, not code):** persistent banner — *"Seminar demo — synthetic data only. Hash + wallet + status are public on Sepolia and cannot be deleted. Not anonymous."* (verbatim from `04-compliance.md` §5); show the reporter address *openly* with explorer link (hiding it looks evasive); compliance Q&A stubs ready ("Is it anonymous? No — pseudonymous"). |
| Effort | S (copy + banner already in App.jsx; keep it) |
| Demo value | M — honesty *is* the demo value with a security architect |
| Risk | Building fake anonymity: **critical** (credibility loss). Honest labeling: none. |
| Contract change? | No (any "anonymous" scheme would require a redesign — CUT) |
| Verdict | **CUT every anonymity mechanism. INCLUDE the honest-caveat UI and the 30-second Q&A answers.** |

### 12. Upvoting / duplicate-merge

**Real-system grounding.** Neither UGC e-Samadhan nor CPGRAMS has public upvoting — grievances are individual entitlements routed to authority, not petitions. CPGRAMS instead fights *duplicates/transfer-closures* with AI validation and closure-quality checks. Prior-art `ravivats/ethereum-complaint-dapp` used upvotes as a differentiator, but without roles/lifecycle it reads as popularity-contest, not redress.

| Dimension | Assessment |
|---|---|
| Upvoting | Needs Sybil resistance (one-wallet-one-vote fails: wallets are free; staff-weighted votes reintroduce centralization; token-weighted votes = tokenization, already out of scope). Adds storage (`mapping(id => mapping(voter => bool))` + counts), new events, new abuse surface, and a governance story you cannot defend in 5 minutes. Demo value is a number going up — low signal for a *transparency* prize. |
| Duplicate-merge | Needs merge-auth (who decides duplicates? staff — then it's just Close-with-reason "duplicate of #N," which §3 already covers with zero new code), or reporter-consent flows (multi-tx coordination, demo-fragile). |
| Effort | M each, plus test burden (double-vote, unvote, merge-access tests) |
| Demo value | L — decorates the demo without strengthening the core claim |
| Risk | Medium (spam, gaming, "why does the most-upvoted hostel complaint jump the queue over an older academic one?" — equity question with no good answer) |
| Contract change? | Yes for real upvoting (votes mapping + events); avoidable for merge-via-remark |
| Verdict | **CUT both. Cover duplicates with the §3 resolution note ("duplicate of #3 — see timeline there") and move on.** |

### 13. Export / print: complaint receipt PDF, CSV of cases

**Real-system grounding.** Docket/receipt is the citizen artifact: e-Samadhan/CPGRAMS give a registration number + printable acknowledgement; DARPG analytics run on exported case data. A receipt the judge can hold (or photograph) extends the demo beyond the stage.

| Dimension | Assessment |
|---|---|
| Receipt | **INCLUDE via print-CSS, not a PDF lib.** A `Print receipt` button that renders a clean print-only layout (ID, category, contentHash, reporter, status, submitted/updated times, timeline with tx hashes, Etherscan links, fictional-data footer) + `window.print()` → Save-as-PDF. Zero deps, works offline, no `jsPDF`/`html2canvas` weight or font-embedding bugs in <2 days. |
| CSV | **INCLUDE.** One function over the cached case array: `id,category,status,reporter,contentHash,createdAt,updatedAt,txHashes` → Blob download. Lets the evaluator "take the dataset" — strong transparency gesture, ~20 lines. |
| Effort | S (both frontend-only) |
| Demo value | H-per-cost — the receipt is the physical takeaway; CSV signals auditability |
| Risk | Near zero; test print preview once (Chrome + one mobile) |
| Contract change? | No |
| Verdict | **INCLUDE both; keep them dependency-free.** |

### 14. Accessibility & polish: empty states, loading skeletons, toasts, keyboard nav, responsive, dark mode

**Real-system grounding.** Not grievance-specific — but "actually looks good" is in the brief, and evaluators punish blank screens, stuck spinners, and unreadable mobile layouts more than missing features. Standards: WCAG 2.1 (https://www.w3.org/TR/WCAG21/); skeleton/empty/error guidance — skeletons reduce perceived load for full-page sections (https://www.nngroup.com/articles/skeleton-screens/), loading/empty/error/success states need accessible names not just animation (https://accessibility.build/blog/accessible-loading-empty-error-states ; https://www.carbondesignsystem.com/building-blocks/core/patterns/loading).

| Item | Verdict + notes |
|---|---|
| Empty states | **INCLUDE.** Every list needs one: no cases yet ("Submit the first fictional complaint"), no timeline events ("history unavailable — showing current status + Retry"), no search matches ("clear filters"). Highest polish-per-line. |
| Loading skeletons | **INCLUDE (light).** Skeleton rows for dashboard/timeline while `queryFilter` runs; never a bare spinner >500 ms. Keep to CSS-only shimmer, `aria-busy`/`aria-live` polite. |
| Toasts | **INCLUDE.** Broadcast (`tx.hash` + Etherscan link) → confirmed (`status===1` + timeline refresh) → reverted/rejected (`4001` friendly, `CALL_EXCEPTION` reason, form text preserved) — pattern already in `03-frontend.md` §7. |
| Keyboard nav / focus | **INCLUDE cheap wins.** Real `<button>`s, visible `:focus-visible`, tab order Submit→Track→Staff, `Esc` closes modals, timeline nodes reachable. Full ARIA audit: DEFER. |
| Responsive | **INCLUDE (required).** Single-column <720 px; staff table → cards; test on one Android + one laptop. Demo-day judges hold phones. |
| Dark mode | **DEFER.** Theming doubles visual QA (contrast, badges, print-CSS) for near-zero security-story value. If the base palette already uses CSS variables, a `prefers-color-scheme` media tweak is acceptable; a toggle + persisted theme system is not worth the half-day. |
| Effort | S total for the INCLUDE set; M for dark mode |
| Demo value | H (collectively "actually looks good"); dark mode alone: L |
| Risk | Low, except dark-mode contrast regressions — another reason to defer |
| Contract change? | No |
| Verdict | **INCLUDE everything except dark mode; dark mode DEFER.** |

### 15. Multi-admin / multisig

**Real-system grounding.** Real institutions never vest a grievance system in one EOA: UGC requires committee composition (SGRC 6 + invitee) and institutional compliance machinery; CPGRAMS routes across ministries with appellate authorities. On-chain, the standard answer is a multisig (Safe: threshold signatures, "multisig reduces single-point risk but introduces coordination dependencies" — https://safe.global/ ; https://safe.global/blog/what-is-a-multisig-wallet) optionally fronted by a timelock (`AccessControlDefaultAdminRules` / `TimelockController`).

| Dimension | Assessment |
|---|---|
| Mention vs implement | **Mention (INCLUDE in README + 1 slide), never implement in <2 days.** The finding "single EOA admin can rewrite all staff unilaterally" is already documented (`02-contract-architecture.md` §2, `README.md` Security notes). The credible production path — transfer `DEFAULT_ADMIN_ROLE` to a Safe multisig (+ timelock for high-stakes) — is a deployment/ops story, not demo code. Implementing it now means Safe deployment on Sepolia, threshold ceremony across teammates' keys, timelock delays that *fight* the 5-minute demo (every grant takes hours), and a second audit surface. |
| Effort | S to document; M–L to implement + rehearse reliably |
| Demo value | M as a slide ("production path: admin → 2-of-3 Safe + timelock; staff stays `STAFF_ROLE`"); negative as live code (slow, confusing, fragile) |
| Risk | Implementation: **high** (key ceremony, lost-signer lockout on demo day, timelock vs live grants). Documentation: none. |
| Contract change? | No code change — admin transfer is an operational `grantRole`/`renounceRole` step, optionally to `AccessControlDefaultAdminRules`. Do NOT add multisig logic to the registry. |
| Verdict | **CUT implementation. INCLUDE the 3-line production note + slide diagram.** |

---

## Ranked shortlist detail (the 6 to build, in order)

1. **Hero timeline** — `TrackView`: rail + node cards (status, time, actor, tx link) + live `contract.on` append + `getComplaint` fallback. *Done criterion:* airplane-mode test shows fallback, not blank.
2. **Search/filter dashboard** — `StaffView → All cases`: ID search, status/category/reporter filters, 20/page, `?id=` deep link. *Done:* 30 seeded localhost cases filter instantly.
3. **Stats strip** — `StaffView → Overview`: 4 count cards + avg-resolution + aging list with demo-threshold labels. *Done:* zero cases shows "—", not NaN.
4. **Role admin panel** — `AdminView` (new tab, admin-gated): grant/revoke form + `RoleGranted/Revoked` feed + `hasRole` badges. *Done:* revoke→act→revert demonstrated in rehearsal.
5. **Case-ID UX + receipt/CSV** — copy + QR + deep link + Etherscan links everywhere; `Print receipt` (print-CSS) + `Export CSV`. *Done:* phone camera opens a case from QR; CSV opens in Sheets.
6. **Category enum + resolution notes** — `SubmitView` category dropdown; `StaffView` required note on Resolve/Close rendered in timeline. *Done:* closing without a note is blocked in UI (not consensus); note hash verifies.

Build in this order; stop wherever the clock runs out — every prefix of the list is a shippable demo.

## Do-not-build list (with reasons)

| # | Cut | One-line reason |
|---|---|---|
| 1 | On-chain SLA/escalation enforcement | Timestamp-trust + auth-design trap; display aging instead (§10) |
| 2 | Email/SMS/push notifications | Needs backend + PII + consent; push unreliable cross-browser (§9) |
| 3 | Anonymity/ZK/stealth reporting | Contradicted by public `reporter`; fake privacy kills credibility (§11) |
| 4 | Upvoting / likes / prioritization queue | Sybil-gameable; grievances aren't petitions (§12) |
| 5 | Duplicate-merge workflow | Covered by "duplicate of #N" resolution note (§12) |
| 6 | Storacha/IPFS file pinning | Keys + gateways + permanent-public-copy; local IndexedDB instead (§2) |
| 7 | Multisig implementation | Ops ceremony that fights the 5-min demo; document the path (§15) |
| 8 | Dark mode theme system | Doubles visual QA for zero security-story value (§14) |
| 9 | On-chain history arrays / factory / proxy | Already rejected in `02-contract-architecture.md` §§1–2; events suffice |
| 10 | Severity-on-chain / department routing engine | Subjective + governance questions with no demo payoff (§1) |
| 11 | `localStorage` for files | 5 MB sync cap + private-mode crashes; IndexedDB or nothing (§2) |
| 12 | On-chain string storage for notes | LOG-gas beats SSTORE-gas; event-only + off-chain mirror (§3) |

## Revised screen map (polished demo, 4 tabs + deep links)

```text
Header (always): brand · chain pill (Sepolia 11155111) · wallet pill · [wrong-chain banner] · [read-only banner] · fiction banner
├── Submit — category dropdown + textarea + optional evidence (IndexedDB ≤2 MB, hash preview) → broadcast toast + Etherscan link → success card (ID big, Copy + QR + [Track it] + [Print receipt])
├── Track (?id=) — ID search + category/status chips (read-only OK) → case header (ID, category badge, status badge, reporter+copy, hash+copy, Etherscan) → HERO TIMELINE rail → staff notes → receipt/CSV buttons → aging footnote
├── Staff — Overview (stats strip: counts/status/category, avg resolution, aging demo list) → All cases (search/filter table, 20/page, skeletons + empty states) → selected-case actions (advance + required note on Resolve/Close, toasts, revert reasons)
└── Admin (admin-gated; others see "connect an admin wallet") — staff grant/revoke form + hasRole badges + RoleGranted/Revoked feed + production-note card (Safe + timelock path) + contract address + deploy block
Footer: contract address · deploy block · "text in this browser; hash+status on-chain; not anonymous; not official" · CSV export
```

New-tab cost: one `AdminView.jsx` + `Overview` section inside `StaffView`; everything else extends existing `SubmitView`/`TrackView`. No router lib needed — `?id=` parsed on load + `goTrack(id)` as today.

## Contract changes required (minimal, pre-deploy — no migration needed)

> Status: `contracts/` not yet in repo; spec is `02-contract-architecture.md` §10. Apply the delta below before first Sepolia deploy so there is exactly one deployment.

```solidity
// ADDITIONS only — no signature removals (existing tests keep passing; add new ones).
enum Category { Academic, Hostel, Facility, FeesAdmin, Other }

struct Complaint {
    uint256 id;
    address reporter;
    bytes32 contentHash;
    Status status;
    Category category;          // NEW — packed with Status (uint8s)
    uint64 createdAt;
    uint64 updatedAt;
}

event ComplaintSubmitted(
    uint256 indexed id,
    address indexed reporter,
    Category indexed category,  // NEW indexed — enables "all Hostel cases" filter
    bytes32 contentHash,
    uint64 createdAt
);
// StatusUpdated unchanged (keep indexed oldStatus/newStatus + updatedBy per 02 §5).
event RemarkAdded(               // NEW — reasoned-disposal trail (CPGRAMS mirror)
    uint256 indexed id,
    address indexed author,
    bytes32 noteHash,            // keccak256(bytes(noteText)); verify off-chain mirror
    string note                 // synthetic only; capped ~500 chars frontend-side
);

function submitComplaint(bytes32 contentHash, Category category)
    external returns (uint256 id);                       // CHANGED sig — update tests/ABI export
function addRemark(uint256 id, bytes32 noteHash, string calldata note)
    external onlyRole(STAFF_ROLE);                       // NEW — staff-only; emits RemarkAdded
// getComplaint / updateStatus / closeComplaint / totalComplaints: UNCHANGED
// (frontend enforces "note required on Resolve/Close"; contract does not — demo cannot stall).
```

NatSpec/README note to add alongside (turns the biggest evaluator objection into a disclosed tradeoff):

> `category` is filer-selected routing metadata, not a UGC Regs 2023 head finding. `RemarkAdded.note` is public log data (synthetic only) — integrity-anchored via `noteHash`, not confidential. No deadlines are enforced on-chain; aging badges in the UI use demo thresholds and do not implement the UGC 15/30-day or CPGRAMS 21/30-day clocks.

Test delta (append to `02-contract-architecture.md` §8 list): submit with each `Category` + `ComplaintSubmitted` args; `addRemark` by staff emits + verifies, by non-staff reverts `AccessControlUnauthorizedAccount`; over-long note reverts only if a contract cap is added (recommend frontend-only cap, no contract cap to avoid griefing-test debates); category preserved across transitions.

## Demo-script hooks (where each shortlist item pays off)

- 0:00 — Overview stats + "21-day CPGRAMS / 15-30-day UGC clocks exist; ours are demo aging badges, not enforcement" (honesty up front).
- 0:30 — Submit with category + optional local evidence; show composite hash; copy ID + QR.
- 1:30 — Staff advance + timeline appends live; student retry reverts (unchanged core beat).
- 2:30 — Resolve **with required note** → Close **with note**; timeline shows reasons; "this is our reasoned-disposal stub (CPGRAMS mirror)."
- 3:30 — Dashboard filter ("all Hostel cases"), stats, judge reads `getComplaint` wallet-less, judge scans QR on their phone, admin tab shows `RoleGranted` feed.
- 4:30 — Close with production path (Safe + timelock), EDPB/DPDP honesty line, CSV/receipt takeaway.

## Sources

- UGC Redressal of Grievances of Students Regulations, 2023 (Gazette PDF): https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf
- UGC e-Samadhan portal + About (ID tracking, 15/20-day tiers, 1800-111-656): https://samadhaan.ugc.ac.in/ ; https://samadhaan.ugc.ac.in/Pages/AboutUs
- UGC student-entitlement guidelines (hostel/amenity heads): https://www.ugc.gov.in/pdfnews/4336926_studentsentitlementguidelines.pdf
- CPGRAMS portal + FAQ (registration number, 21-day disposal): https://pgportal.gov.in ; https://pgportal.gov.in/Home/Faq
- DARPG comprehensive guidelines (21-day, interim reply, 3-day priority, appeal, fake-closure checks): https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY3MHJpZXZhbmNlc0cGRm
- PIB/DARPG disposal timelines + weekly review: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2088830
- CPGRAMS supporting-documents intake + registration-ID flow: https://thelogicalindian.com/facing-issues-with-government-services-cpgrams-solved-over-1-lakh-complaints-last-month-heres-how-you-can-use-it/
- CPGRAMS 21-day / 3-day-priority explainer: https://aisewak.com/blog/grievance-reference-number-status-calls
- DPDP Act 2023 (MeitY PDF): https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf
- EDPB Guidelines 02/2025 v2 on blockchain (hash/address as personal data, §§52/104–105): https://www.edpb.europa.eu/documents/guideline/guidelines-022025-on-processing-of-personal-data-through-blockchain_en
- OpenZeppelin AccessControl 5.x (grant/revoke, RoleGranted/Revoked): https://docs.openzeppelin.com/contracts/5.x/access-control ; https://docs.openzeppelin.com/contracts/5.x/api/access
- Ethers v6 getting-started (provider/signer, queryFilter, tx.wait, getEvent): https://docs.ethers.org/v6/getting-started/
- Alchemy eth_getLogs limits (~10 blocks free): https://www.alchemy.com/docs/reference/eth-getlogs
- Infura eth_getLogs constraints (10k results / 10 s / -32005): https://docs.infura.io/reference/ethereum/json-rpc-methods/eth_getlogs
- Ethereum data/analytics (indexers vs logs): https://ethereum.org/developers/docs/data-and-analytics/
- eth_getLogs has no timestamps (extra getBlock needed): https://github.com/ethereum/execution-apis/issues/295
- Storacha upload service (CID = hash of bytes): https://github.com/storacha/upload-service
- Storacha migration/shutdown context: https://octopin.app/blog/storacha-migration-playbook
- localStorage vs IndexedDB quotas (5 MB vs quota-based): https://signaldb.js.org/browser-storage/ ; https://we.inc/guides/indexeddb-vs-localstorage ; https://dev.to/tene/localstorage-vs-indexeddb-javascript-guide-storage-limits-best-practices-fl5
- Web Storage availability/quota/private-mode: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API
- Safe multisig (threshold model, team tradeoff): https://safe.global/ ; https://safe.global/blog/what-is-a-multisig-wallet
- Push API + reliability caveats: https://developer.mozilla.org/en-US/docs/Web/API/Push_API ; https://www.dr-lex.be/info-stuff/web-push.html ; https://stackoverflow.com/questions/79215345/reliability-of-web-push-notifications-in-pwa ; https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- WCAG 2.1: https://www.w3.org/TR/WCAG21/
- Skeleton screens (Nielsen Norman Group): https://www.nngroup.com/articles/skeleton-screens/
- Accessible loading/empty/error states: https://accessibility.build/blog/accessible-loading-empty-error-states ; https://www.carbondesignsystem.com/building-blocks/core/patterns/loading
- EIP-1193 (wallet errors 4001/4902, chainChanged/accountsChanged): https://eips.ethereum.org/EIPS/eip-1193
- Prior in-repo research this builds on: `docs/research/v2/02-contract-architecture.md`, `03-frontend.md`, `04-compliance.md`, `college-complaint-dapp-research.md` §5 (cut list), `docs/demo-script.md`.

*Document status: research only. Implementation, tests, and deployment manifests live outside this file.*
