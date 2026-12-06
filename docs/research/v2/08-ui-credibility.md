# 08 — UI Credibility Design Brief (BMS Samadhan dapp)

> Goal: look like an **institutional grievance service** (CPGRAMS / UGC e-Samadhan / GOV.UK), not a crypto template.
> Brand: maroon `#7A1C1C`, navy `#1B2A4A`, paper `#FAF7F2`, gold `#C9A227`; Fraunces (display), Public Sans (body), JetBrains Mono (hashes/IDs).
> Stack: React + Vite, plain CSS. Demo audience: security/blockchain architect.
> Convention: every factual claim carries a source URL. Contrast ratios below were computed with the WCAG relative-luminance formula (same as WebAIM checker) — re-verify at https://webaim.org/resources/contrastchecker/.

---

## 1. What real grievance / civic portals do (and why they feel trustworthy)

Studied: **CPGRAMS** (pgportal.gov.in — registration number + "View Status" flow, statuses Pending / Under Process / Resolved), **UGC e-Samadhan** (single-window docket number, role-based access, bureau-head review, time-bound resolution), **GOV.UK Design System** (confirmation panel, tags, plain-language microcopy), **NHS digital service manual** (confirmation page), **Passport Seva / DigiLocker / Estonia e-services** (step indicators, receipts, multilingual help).

Key sources:
- CPGRAMS tracking flow (registration no. + mobile/email + captcha; statuses Pending/Under Process/Resolved): https://nationalinfodesk.com/cpgrams-grievance-portal ; https://citizenpower.in/blog/how-to-track-cpgrams-complaint-status
- UGC e-Samadhan docket number, role-based access, weekly bureau-head review: https://government.economictimes.indiatimes.com/news/education/ugcs-e-samadhan-portal-to-address-multiple-queries-in-a-short-deadline/94247775 ; https://www.adda247.com/teaching-jobs-exam/ugc-e-samadhan-portal
- GOV.UK confirmation pages (reference number + what-happens-next + save/print record): https://design-system.service.gov.uk/patterns/confirmation-pages/ ; https://www.gov.uk/service-manual/design/confirmation-pages
- GOV.UK Tag component (sentence-case, light bg + dark text, never colour-alone, never clickable): https://design-system.service.gov.uk/components/tag/
- NHS confirmation pattern (reference number in panel + what-happens-next + feedback link): https://service-manual.nhs.uk/design-system/patterns/confirmation-page
- Transaction-confirmation UX guidance (humanise tx data, explicit Pending/Confirming/Confirmed, explorer link, plain-language failures): https://chainscorelabs.com/guides/core-blockchain-concepts-and-architecture/transaction-lifecycle/how-to-design-transaction-confirmation-ux
- Accessible loading/empty/error states (`role=status/alert`, `aria-busy`, focus discipline, reduced motion): https://rogabot.com/articles/accessible-loading-empty-error-states-guide.html ; https://kompassify.com/blog/loading-state-ux-guide ; https://www.modern-framework-accessibility.com/core-accessibility-principles-for-modern-frameworks/reduced-motion-and-animation-accessibility/accessible-loading-skeletons-and-spinners
- WCAG contrast thresholds (4.5:1 body / 3:1 large / 3:1 non-text; never colour-alone 1.4.1): https://ultimatedesigntools.com/blog/color-contrast-wcag-guide ; https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- Etherscan verification semantics (green check = source matches bytecode, NOT audited/safe; proxies need implementation + admin check): https://docs.etherscan.io/contract-verification/verify-with-api ; https://cryptouniversity.network/guides/how-to-see-whether-token-contract-is-verified

### (a) 10 copyable trust patterns

| # | Pattern | What to copy exactly | Source |
|---|---|---|---|
| T1 | **Case ID is the hero** | After submit: large confirmation panel with `Complaint ID #<n>` + tx hash + "what happens next" + save/print receipt button. Reference number is the only handle the user keeps — make it unmissable, copyable, printable. | GOV.UK confirmation panel + CPGRAMS registration-number flow |
| T2 | **Status chips with text, never colour-alone** | Sentence-case pills: `Submitted · Under review · Resolved · Rejected`, light tint bg + dark text + optional icon/shape. Keep one colour per status everywhere. | GOV.UK Tag guidance |
| T3 | **Breadcrumb / step indicator** | `Home › Track › Complaint #42` + a 3-step submitter (`1 Describe › 2 Review › 3 Receipt`). Looping users get frustrated — linear steps only. | GOV.UK step-by-step / ONS patterns |
| T4 | **Plain-language "what happens next"** | "Your complaint is recorded on Sepolia. Staff review usually takes X days. You can track it with ID #n — no account needed." No jargon ("finality", "gas") on student screens. | GOV.UK/NHS confirmation guidance |
| T5 | **Visible timestamps on everything** | Every timeline row: absolute local time (`06 Dec 2026, 14:32 IST`) + block number + tx link. Plus "data as of block N · updated Xs ago · Retry". | Etherscan tx table (Status/Timestamp/Gas) |
| T6 | **Print / save receipt** | A "Print receipt" button on the confirmation + Track page rendering a clean receipt (ID, hash, status, timeline, contract address). Users screenshot/bookmark confirmations — design for it. | GOV.UK "save a record as PDF" requirement; NHS note that users screenshot confirmations |
| T7 | **Explicit network + contract identity bar** | Persistent header strip: `Sepolia testnet · Contract 0x1234…abcd ✓ verified ↗ · Block 7,412,009`. Wrong network → banner + one-click switch (see copy table). | Etherscan verified-badge + ChainScore "never leave user in dark" |
| T8 | **Humanised transactions** | Never show raw hex `data`. Show "Register complaint #42 · 0.00031 ETH fee · Confirm in MetaMask", then Pending → Confirming (n/2) → Confirmed with explorer link. State spending/fee limits explicitly. | ChainScore tx-confirmation guide |
| T9 | **Role + scope honesty** | Header shows current role (`Student view · Staff: Dr. Rao 0xabc… ›` or `Read-only — connect wallet for staff actions`). Staff buttons disabled with tooltip + contract enforces `isStaff` (never hide-only). | UGC e-Samadhan role-based access; Etherscan "don't trust badge alone" logic |
| T10 | **"Demo data only" + privacy notice** | Footer + submit-page notice: what is on-chain (hash + status) vs off-chain (text in *this browser only*), no personal data on-chain. Sets correct expectations for an architect. | CPGRAMS multilingual/helpdesk + localStorage/XSS caution in `docs/research/v2/03-frontend.md` §6 |

---

## 2. Web3 UX: credible vs scammy

### Credible (copy these)

- **Uniswap / Aave**: one primary action per screen, human-readable summary ("Swap 1 ETH → ~3,200 USDC"), fee shown *before* confirm, tx hash + explorer link immediately after broadcast, Pending/Confirmed/Failed in plain words. Source: https://chainscorelabs.com/guides/core-blockchain-concepts-and-architecture/transaction-lifecycle/how-to-design-transaction-confirmation-ux
- **Etherscan**: tabular tx detail (Status / Timestamp / Gas / From→To), green ✓ = *source matches bytecode* (not "safe"), copy button on every hash, "Click to see more" for contract internals. Copy the *table + copy buttons*, not the density. Sources: https://docs.etherscan.io/contract-verification/verify-with-api ; https://cryptoslate.com/guides/what-is-etherscan
- **Safe multisig**: explicit network label, address book names, "this transaction will…" simulation summary, queue states (Awaiting signatures → Ready → Executed). The lesson: *state + next actor* always visible.
- **ENS**: address → name resolution with truncation fallback (`0x12…9f3c`), identicon/blockie + copy affordance.
- Conventions to adopt: `0x1234…abcd` + copy icon (full value in `title` + click-to-copy), `View on Sepolia Etherscan ↗` on every hash, "Verified source ↗" link next to the contract address, network pill in the header, tx states as **Pending (amber) → Confirming n/2 (blue) → Finalised (green) / Failed (red + reason + retry)**.

### Scammy (ban these)

Neon/purple gradients on dark, animated coin backgrounds, "CONNECT WALLET 🦊🚀" modal with no context, anonymous team + fake APY counters, countdown timers, "100% safe / audited" badges with no link, unlimited-approval prompts without explanation, raw-hex `data` blobs as the "confirmation". The ChainScore guide explicitly warns: unexplained pending states, surprise outcomes, and undecoded hex are the top trust-killers. A verified Etherscan badge alone proves nothing about safety — scammers verify too (source: Crypto University guide above) — so pair the badge with a link, not a boast.

**Rule of thumb for this dapp:** every wallet interaction must answer *what / why / cost / what-next* before the popup, and *state / proof / recourse* after it.

---

## 3. Dashboard skeleton (Zendesk / Freshdesk / Linear / Jira Service Management)

Common skeleton across all four: **left list + centre/right detail + right/below activity timeline**, with filters above the list and status chips on every row. Sources: Zendesk↔Linear integration docs describe the shared model (ticket subject/description/comments ↔ issue title/status/assignee/labels): https://linear.app/docs/zendesk ; https://www.kustomer.com/resources/blog/zendesk-vs-jira-service-management

```
+------------------------------------------------------------------+
| Header: BMS crest · BMS Samadhan · Sepolia pill · contract ✓ · role|
+----------+-------------------------------------------------------+
| SIDEBAR  | DETAIL                                                  |
| Search   | #42 Water cooler broken — Block C, 2nd floor [Under review]|
| Filters: | Filed 06 Dec 2026 14:32 · by 0x12…9f · Category: Hostel   |
|  All(18) | ------------------------------------------------------- |
|  Mine(2) | Description (verified ✓ against on-chain hash)          |
|  Pending | ------------------------------------------------------- |
|  Resolved| STAFF ACTIONS (staff only; disabled w/ reason otherwise)  |
| Sort:New | [Acknowledge] [Mark Resolved] [Reject…] + note field     |
| +--------+------------------------------------------------------- |
| LIST     | AUDIT TIMELINE (vertical, newest last)                  |
| #42 ●…   | ● Submitted — student 0x12… — block 7.41M — tx 0xab… ↗   |
| #41 ●…   | ● Acknowledged — staff 0x77… — block 7.42M — tx 0xcd… ↗   |
| (row =   | ○ Resolved — pending (this step explains what's missing) |
|  ID+chip |-------------------------------------------------------- |
|  +title  | PROOF: contract addr ✓ · hash 0x… · "Print receipt"      |
|  +time)  |-------------------------------------------------------- |
+----------+-------------------------------------------------------+
| Footer: demo-data notice · Block N · updated Xs ago · Retry       |
+------------------------------------------------------------------+
```

- **List row**: ID (mono) + status dot+chip + 1-line title + relative time + category. Selected row highlighted with left navy border. Unread/updated rows get a gold tick, not just colour.
- **Filters**: status, category, "filed by me", sort newest/oldest. Counts in parentheses. Persist in URL query (`?status=pending`) so a demo refresh keeps state.
- **Detail header**: ID + title + chip + filing meta + category tag + assignee (staff view).
- **Activity feed**: immutable, append-only, vertical line with dots; each entry = actor + action + timestamp + block + tx link. Pending/future steps shown hollow with "awaiting staff action".
- **Staff actions** live *above* the timeline (Linear-style command row), never inside it.

---

## 4. Screen-by-screen layout skeleton

Global: paper `#FAF7F2` background, white cards with 1px `#E5DFD3` borders + 8px radius, navy `#1B2A4A` header bar with gold `#C9A227` 3px underline, maroon `#7A1C1C` primary buttons, Fraunces page titles (32/40), Public Sans body (16/24), JetBrains Mono for IDs/hashes/blocks. Max content width 1120px, 24px gutters; left-aligned everything.

### S1 — Submit (`/submit`)
1. Title "File a complaint" + 3-step indicator (1 Describe — 2 Review — 3 Receipt).
2. Privacy notice (copy C5) above the form.
3. Form card: Category (select: Hostel / Academics / Facilities / Transport / Other), Title (≤80 chars, counter), Description (textarea, 20–1000 chars, counter + "avoid names/phone numbers"), optional location. No login required — say so.
4. "What happens next" box (copy C4) beside/below the form (side-by-side ≥1024px, stacked below).
5. Sticky action bar: [Review →] (disabled until valid; validation messages inline, `aria-describedby`).
6. Review step: read-only summary + fee estimate + network check + [Confirm in MetaMask]. After broadcast: receipt panel (pattern T1) with ID, tx (Pending → Confirmed live), explorer link, Print + Track buttons.

### S2 — Track (`/track/:id`)
1. Breadcrumb `Home › Track › #42` + big ID heading + status chip + category tag.
2. Read-only-friendly: works with **no wallet** (reads via public RPC; banner only if degraded).
3. Search-by-ID bar at top (accepts `42` or pasted tx hash; resolves to ID).
4. Detail card: title, description (or "text only on filing device" fallback), filed-by (truncated), filed-at + block, current handler.
5. Vertical audit timeline (see §5): Submitted → Acknowledged → Resolved/Rejected, each with actor/timestamp/block/tx.
6. Proof box: contract address ✓ + hash + "Verify on Etherscan ↗" + Print receipt.
7. Empty/invalid-ID state (copy C10), stale-data banner with Retry (copy C8).

### S3 — Staff dashboard (`/staff`)
1. Requires wallet + `isStaff(account)`; non-staff sees copy C9 (read-only list, actions disabled with reasons).
2. KPI strip (4 small cards): Open / Under review / Resolved (7d) / Avg. first-response. Numbers large, labels small — institutional, not "TVL".
3. List + detail skeleton from §3. Filters + search + pagination (10/page).
4. Bulk-safe single-item actions only (demo scale): Acknowledge / Resolve / Reject + mandatory note field for Reject/Resolve ("recorded on-chain as event note hash / shown to student"). Confirm modal humanises the tx (what/cost/irreversible-note) before wallet popup.
5. Wrong-network banner (copy C6) gates all writes.

### S4 — Admin / deployment (`/admin`, staff-only)
1. Contract card: address + verified ✓ + "View source ↗", deployer, deploy block, chain, ABI version.
2. Staff roster: list of `isStaff` addresses with add/remove (each a confirmed tx with timeline entry — nothing silent).
3. Health panel: latest block, RPC endpoint (keyed vs public), last event-scan range, storage mode (local/memory), "Re-check" button.
4. Danger zone (visually separated, maroon outline): redeploy/rotate notices with "old IDs stay on old deployment" warning (copy C12).

---

## 5. Status / timeline visualisation

- **Vertical line, left rail**: solid dots = completed, hollow dot = current/pending, greyed + dashed connector = future. Never colour-alone: each node also has a label + timestamp (WCAG 1.4.1).
- **Row content**: `Action — Actor name/role (0x12…9f3c + copy) — 06 Dec 2026, 14:32 IST — Block 7,412,009 — tx 0xab…12 ↗`. Hash in JetBrains Mono 13px, truncated with full value on hover/click.
- **States**: Submitted (navy), Under review (amber/brown text on tint — not yellow-on-white), Resolved (dark green text on green tint), Rejected (dark red text on red tint). Pending rows pulse *once* then static; honour `prefers-reduced-motion` (static under reduce).
- **Accessibility**: timeline is an `<ol>` with `<time datetime>`, status text (not icon-only), focus-visible on tx links, live region `role="status"` announces "Complaint #42 is now Under review" without moving focus; errors use `role="alert"`.
- **Empty/future**: "No staff action yet — expected within 3 working days." with the SLA text, not a blank gap.

---

## 6. Trust microcopy — 12 strings (paste-ready)

| # | Situation | Copy (exact) |
|---|---|---|
| C1 | Submit privacy notice | "Only a fingerprint (hash) and the status go on the blockchain. Your description stays in this browser. Don't include your phone number, address, or anyone's full name." |
| C2 | Demo-data banner | "Demo on Sepolia testnet — data resets and has no official standing. Nothing here leaves the test network." |
| C3 | No wallet (read-only) | "No wallet needed to track. Connect MetaMask only if you are filing or are staff. Tracking works without it." |
| C4 | What happens next | "What happens next: your complaint is recorded (usually under 30 seconds). Staff review typically takes 3 working days. Keep your complaint ID — you need nothing else to track it." |
| C5 | Wrong network | "You're on {chain} — this demo runs on Sepolia. [Switch to Sepolia] No funds move; switching only changes which network your wallet talks to." |
| C6 | Tx pending | "Recording on Sepolia… tx 0x12…ab ↗ (usually < 30 s). Keep this tab open — your receipt appears automatically." |
| C7 | Tx confirmed | "Recorded ✓ — Complaint #42, block 7,412,009. [View on Etherscan ↗] [Print receipt]" |
| C8 | Tx failed / rejected | Failed: "Not recorded — the transaction failed (reason: {reason}). Nothing changed. [Try again]". Rejected in wallet: "You cancelled in MetaMask — nothing was submitted. Your text is still in the form." |
| C9 | Not staff | "0x12…9f is not a staff account, so actions are disabled. If you are staff, switch to your staff wallet. Writes are also enforced by the contract, not just hidden." |
| C10 | Unknown / empty | "No complaint #999 on this deployment (contract 0xab…cd, Sepolia). Check the ID or file a new one. [File a complaint]" |
| C11 | Stale / RPC degraded | "Showing data from block 7,411,980 · updated 4 min ago — network is slow. [Retry live data]" |
| C12 | Storage / redeploy honesty | "Description only exists on the device that filed it (this browser). On other devices you'll see the verified fingerprint + status. After a redeploy, old IDs belong to the old contract — they won't appear here." |

Tone rules (GOV.UK/NHS): second person, active voice, no emoji, no "blockchain magic" — say *what changed, who did it, when, proof link, what next*.

---

## 7. Accessibility & polish checklist

### Contrast (measured, WCAG 1.4.3/1.4.11)
| Pair | Ratio | Verdict |
|---|---|---|
| Maroon `#7A1C1C` on paper `#FAF7F2` | **9.77:1** | ✅ body text |
| Navy `#1B2A4A` on paper `#FAF7F2` | **13.31:1** | ✅ body text / header text |
| White on maroon `#7A1C1C` | **10.45:1** | ✅ button text |
| White on navy `#1B2A4A` | **14.22:1** | ✅ header/button text |
| Navy `#1B2A4A` on gold `#C9A227` | **5.88:1** | ✅ large text / chips only (never body) |
| Gold `#C9A227` on white/paper | **2.26–2.42:1** | ❌ **FAIL — never body text, never white-on-gold.** Gold = 3px rules, borders, selected-row accents, large (≥24px) display only. |
| Muted body text | use `#3D4451`-or-darker on paper (≥4.5:1) | ✅ (verify any grey in checker) |

### Checklist (ship-gate)
- [ ] **Heads**: semantic landmarks (`header/nav/main/footer`, one `h1` per view), breadcrumb `aria-label="Breadcrumb"`, timeline as `<ol>`, every hash link has discernible text ("View tx 0xab… on Etherscan").
- [ ] **Focus**: 2–3px solid gold/navy outline with ≥3:1 change (WCAG 2.4.11/2.4.13 target), never remove outlines, focus goes to receipt heading after submit and to error summary on validation failure.
- [ ] **Live regions**: `role="status"` (+ `aria-busy`) for pending/confirmed/refresh; `role="alert"` for failures; skeleton container `aria-hidden`, announcement in the live region; never move focus for background refreshes.
- [ ] **Reduced motion**: `@media (prefers-reduced-motion: reduce)` kills shimmer/pulse/animations; pending shown statically.
- [ ] **Keyboard**: all actions real `<button>`/links, modals trap + `Esc` closes + return focus, copy buttons confirm via live region ("Complaint ID copied").
- [ ] **Responsive**: ≥1024px two-column (list 380px + detail flex); 640–1023px single column with detail below list; <640px stacked, timeline compresses (time under actor), tables → definition lists, sticky action bar full-width. Touch targets ≥44px.
- [ ] **Loading**: skeleton rows shaped like content (never blank page), each async panel has skeleton → content → error; 20 s RPC timeout + retry (see `03-frontend.md` §8).
- [ ] **Empty/error/toast**: every list has an empty state (C10-style + CTA); errors show reason + recovery button (C8/C11), never a bare spinner; toasts bottom-right, auto-dismiss ≥6 s, also in live region, with "View" action where relevant.
- [ ] **Print**: `@media print` renders receipt cleanly (B&W-safe: statuses readable without colour, URLs expanded, header/footer chrome hidden).
- [ ] **No colour-alone**: every status pairs colour + text label (+ icon/shape); charts/KPIs labelled numerically.

---

## 8. Anti-patterns that scream "student project" (ban list)

1. **Centred everything** — centre only the confirmation panel + empty states; body/list/detail stay left-aligned on a grid.
2. **Inconsistent spacing/radii** — lock to 4/8/16/24px scale, one 8px card radius, one border colour; audit before demo.
3. **Too many colours / theme soup** — 4 brand tokens only (+ tints for chips + semantic green/red reserved for Resolved/Failed). No gradients, no per-page accent.
4. **Emoji as iconography** (✅🦊🚀 for status/wallet) — use text chips + simple SVG (check/clock/cross/copy/external) or none.
5. **Lorem ipsum / default Vite copy / "Connect Wallet" with no context** — every screen has real BMS copy; wallet button states its purpose ("Connect staff wallet").
6. **Unstyled default buttons / blue links on paper** — one button system (maroon solid primary, navy outline secondary, quiet tertiary), links navy + underline.
7. **No empty / error / loading states** — blank panels, infinite spinners, and silent failures are demo-killers; each async view ships all three (see checklist).
8. **Fake trust signals** — "Audited ✓ / 100% Secure / Official" badges, invented stats ("2,400+ complaints resolved"), or an Etherscan ✓ claimed as a safety proof. Replace with: real contract link, real block/tx data, honest "demo / testnet" labelling.

---

## Sources (canonical)

- https://design-system.service.gov.uk/patterns/confirmation-pages/
- https://www.gov.uk/service-manual/design/confirmation-pages
- https://design-system.service.gov.uk/components/tag/
- https://service-manual.nhs.uk/design-system/patterns/confirmation-page
- https://nationalinfodesk.com/cpgrams-grievance-portal
- https://citizenpower.in/blog/how-to-track-cpgrams-complaint-status
- https://government.economictimes.indiatimes.com/news/education/ugcs-e-samadhan-portal-to-address-multiple-queries-in-a-short-deadline/94247775
- https://www.adda247.com/teaching-jobs-exam/ugc-e-samadhan-portal
- https://chainscorelabs.com/guides/core-blockchain-concepts-and-architecture/transaction-lifecycle/how-to-design-transaction-confirmation-ux
- https://docs.etherscan.io/contract-verification/verify-with-api
- https://cryptouniversity.network/guides/how-to-see-whether-token-contract-is-verified
- https://cryptoslate.com/guides/what-is-etherscan
- https://linear.app/docs/zendesk
- https://www.kustomer.com/resources/blog/zendesk-vs-jira-service-management
- https://rogabot.com/articles/accessible-loading-empty-error-states-guide.html
- https://kompassify.com/blog/loading-state-ux-guide
- https://www.modern-framework-accessibility.com/core-accessibility-principles-for-modern-frameworks/reduced-motion-and-animation-accessibility/accessible-loading-skeletons-and-spinners
- https://ultimatedesigntools.com/blog/color-contrast-wcag-guide
- https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- https://webaim.org/resources/contrastchecker/
