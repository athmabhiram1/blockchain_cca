# Report-figures retake v2 — chain + seed + smoke/receipt figures (NOTES-v2-chain)

Date: 2026-12-07. Output dir: `docs/report-figures-v2/` (created fresh; `docs/report-figures/` untouched as backup).
Sibling lane owns terminal figs here (`fig05/06/07`, `NOTES-v2-terminal.md`) — not touched.

## STEP 0 — font check

- Capture host: **Windows Terminal** (new tabs per figure; default profile, no `fontFace`
  override in `settings.json` = **Cascadia Mono**). Console launches route through WT
  (tabbed window). Physical screen 1920x1080 (logical 1536x864, scale 1.25).
- `font-check.png` (1514x786): prints `✔ ✖ ─ │` (via `[char]0x2714/0x2716/0x2500/0x2502`)
  + `BOX: ─ │ MARK: ✔ ✖`, live `PS …>` prompt. **All four glyphs render, zero tofu —
  no font switch needed.** Crop = window rect (1199 logical px wide, ≥1280 physical).
- Method note: `Start-Process powershell -NoExit -Command …` works; `-File` with a bare
  relative path exits instantly (absolute path via `& '…' -Command` works).
  Screenshots: PIL `ImageGrab` on physical pixels = logical `GetWindowRect` × 1.25
  (DPI-aware `GetWindowRect` mismatched and shot black — fixed with scale factor).

## STEP 1 — fresh chain

- Port 8545 was **free** (`netstat` empty; `.node.pid` 27956 stale/dead). No foreign
  process to preserve. Started own `npx hardhat node` (log `node-v2.log`, since deleted).
- Wiped `ignition/deployments/chain-31337/`, deployed Ignition module with
  `ignition/parameters/localhost.json`:
  `0x5FbDB2315678afecb367f032d93F642f64180aa3`, deploy tx
  `0x01de149e…0713469`, **block 1**, status 1.
- On-chain `eth_getCode` **byte-identical** to the deployment artifact
  (`ComplaintRegistryModule#ComplaintRegistry.json` deployedBytecode, 10668 chars).

## STEP 2 — seed story, complaint #1 (BEFORE any smoke run)

Text: "Hostel Block C tap water is brown since Monday morning; warden office informed
twice, no fix yet." `contentHash 0xf6a92b2d…55ff4`, reporter(student)
`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`, staff
`0x70997970C51812dc3A010C7d01b50e0d17dc79C8`. Fresh `JsonRpcProvider` per write
tx (EDR stale-estimateGas quirk pattern from `scripts/smoke-local.mjs`).

| # | op | tx hash | block |
|---|---|---|---|
| 1 | submit(student, Hostel) | `0x0c3079f2…9f8be` | 2 |
| 2 | setAssignee(staff) | `0x0895c4d3…59d87f` | 3 |
| 3 | remark "Plumber scheduled for Block C." | `0x12c140dc…e53e9e` | 4 |
| 4 | UnderReview | `0xa49f334a…c7da50` | 5 |
| 5 | remark "Pipes flushed; water clear now." | `0x1ad9c089…8dff18` | 6 |
| 6 | Resolved | `0xe9618981…a5629e` | 7 |
| 7 | requestAppeal(student) | `0x338d43cf…b56bb1` | 8 |
| 8 | close → **EXPECTED revert `AppealPending(1)`** (`0xbe7ab987…0001`) | — | — |
| 9 | reopen(staff) | `0x7dd4beec…84a3f` | 9 |
| 10 | Resolved | `0x1dff8a82…11d029` | 10 |
| 11 | close | `0xc08c0c85…f0881d` | 11 |

Final `getComplaint(1)`: status **3 (Closed)**, appeal **false**, assignee staff,
contentHash `0xf6a9…`. Full hashes in `seed-state-v2.json`.

## STEP 3 — smoke + receipt figures (each a fresh WT tab, tight crop, visible prompt)

- `fig08-smoke-local.png` + `.txt`: unmodified `node scripts/smoke-local.mjs` run live —
  `total before 1` (seed #1 intact), `submitted id 2` (per-id timeline asserts, safe),
  `close blocked by appeal: true`, `stranger blocked: true`,
  `timeline events { submitted: 1, status: 5, remarks: 2, assignee: 1, appeals: 1 }`,
  **`SMOKE OK`**. No stale-estimateGas hit this run (writeWithRetry in script as backstop).
  Smoke txs = blocks 12–21; head 21, totalComplaints 2.
- `fig20-receipt.png` + `.txt`: receipt of the complaint-#1 submit tx —
  hash `0x0c3079f2…9f8be`, **block 2**, **status 1**, from student, to registry.
- `fig21-getComplaint.png` + `.txt`: `getComplaint(1)` — contentHash `0xf6a9…`,
  status `3 (Closed)`, category 1, reporter/assignee, appeal false.
- All `.txt` = genuine command output (PS 5.1 `Tee-Object` UTF-16 → converted to UTF-8,
  content identical; smoke had no stderr noise). All PNGs eyeballed: output + prompt
  visible, no tofu.

## Fig20 retake + tight re-crops (follow-up, same day)

- **Chain redo (pristine):** restarted own node, wiped `ignition/deployments/chain-31337/`,
  redeployed → same `0x5FbD…0aa3`, deploy tx `0x01de…` block 1, bytecode match.
  Re-ran the SAME seed story; a 14-point check (address, deploy tx/block, bytecode,
  all 11 hashes+blocks, AppealPending(1) revert, final 3/false) printed **all MATCH**,
  `SEED REDO OK` — zero mismatches vs `seed-state-v2.json`/`NOTES-v2-chain.md`.
  (First redo attempt had seeded the chain once with two typo'd literals in the
  throwaway check script — chain values were correct, the literals were not;
  node was restarted a second time and the final chain seeded exactly once. No
  product code involved at any point.)
- **fig20 reprint:** receipt script no longer prints the `contract:` line (externally-owned
  submit tx, so the field was always null — the line read like an error). New
  `fig20-receipt.png` (1515x242) + `.txt`: hash `0x0c30…`, block 2, status 1, from, to.
  Captured in fresh tab `V2-FIG20R` after minimizing 16 background windows (all restored
  by the OS/user afterwards; nothing closed).
- **Tight re-crops (no re-capture):** `fig08` (1515x541), `fig20` (1515x242), `fig21`
  (1514x289) PIL-cropped to content + prompt line only — **pixels otherwise unmodified**
  (pure crop, no rescale/recolor). Filenames unchanged. All three re-eyeballed.

## Substitutions

- None for chain/seed/smoke logic — all commands ran for real, figures are live captures.
- Font-check method detail only (above); no product or figure-content substitution.

## What remains unverified (this lane)

- Sepolia deployment + Etherscan badge; live-network behavior.
- Browser/app figures (sibling lanes); frontend still points at wherever it pointed
  (no `.env` change made in this lane).
- v1 `docs/report-figures/` kept as untouched backup.
