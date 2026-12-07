# Report-figures retake v3 — chain + seed + terminal figs (NOTES-v3-chain)

Date: 2026-12-07. Output dir: `docs/report-figures-v3/` (created fresh; `docs/report-figures-v2/` untouched backup).
NOTE: a sibling lane concurrently wrote `fig05-hardhat-test.png/.txt` into this same dir
(08:19–08:20, while this lane worked) — NOT this lane's files, NOT touched.

## STEP 0 — font check

- Capture host was **locked** (lock screen on ImageGrab), so screenshots use the **PrintWindow**
  API (`PrintWindow(hwnd, PW_RENDERFULLCONTENT)` + `GetDIBits` → PNG), which renders the
  target WT window off-screen. No edge bleed possible (single-window render).
- `font-check.png` (1650x875, window 1320 logical px wide ≥ 1280): prints `✔ ✖ ─ │`
  (via `[char]0x2714/0x2716/0x2500/0x2502`) + `BOX: ─ │ MARK: ✔ ✖`, live `PS …>` prompt.
  **All four glyphs render, zero tofu — no font switch needed** (default WT/Cascadia Mono).
- Method: `Start-Process wt powershell -NoExit -File <abs-path.ps1>`; window found by title,
  sized with `MoveWindow`, captured after `DONE` marker / output settle.

## STEP 1 — fresh chain

- Port **8545 was free** (no listener; `.node.pid` 27956 stale/dead). Started own
  `npx hardhat node --port 8545`. Wiped gitignored `ignition/deployments/chain-31337/`
  (untracked, regenerable; no live consumer — port was free), deployed Ignition module
  with `ignition/parameters/localhost.json` (one false-start node+seed discarded after a
  seed-script bugfix; node restarted, deployment wiped again, chain re-seeded exactly once).
- Registry `0x5FbDB2315678afecb367f032d93F642f64180aa3`, deploy tx
  `0x01de149ebfaf1d59881b258e6ed7a376c946e824484a7b3cf5d23f24d0713469`,
  **block 1**, status 1.
- On-chain `eth_getCode` **byte-identical** to artifact `deployedBytecode` (10668 chars).

## STEP 2 — seed story (BEFORE any smoke run), fresh JsonRpcProvider per write tx

Reporter(student) `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`,
staff `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`.
Complaint #1 text+hash identical to v2 (`Hostel Block C tap water is brown…`,
`0xf6a92b2d…55ff4`); all #1 hashes/blocks match v2 exactly.

| # | op | tx hash | block |
|---|---|---|---|
| 1 | submit(student,Hostel) | `0x0c3079f2…9f8be` | 2 |
| 1 | setAssignee(staff) | `0x0895c4d3…59d87f` | 3 |
| 1 | remark "Plumber scheduled for Block C." | `0x12c140dc…53e9e` | 4 |
| 1 | UnderReview | `0xa49f334a…c7da50` | 5 |
| 1 | remark "Pipes flushed; water clear now." | `0x1ad9c089…8dff18` | 6 |
| 1 | Resolved | `0xe9618981…a562a9e` | 7 |
| 1 | requestAppeal(student) | `0x338d43cf…56bb1cdb` | 8 |
| 1 | close → **EXPECTED revert `AppealPending(1)`** (staticCall; reverting txs never mine on Hardhat — the recorded "hash" is the revert-data payload `0xbe7ab9…0001`) | — | — |
| 1 | reopen(staff) | `0x7dd4beec…84a3f` | 9 |
| 1 | Resolved | `0x1dff8a82…11d029` | 10 |
| 1 | close | `0xc08c0c85…f0881d` | 11 |
| 2 | submit(student,Mess "Mess food quality dropped…") | `0xebd33785…9009a22` | 12 |
| 2 | UnderReview | `0x4e72c821…301a0a4cf` | 13 |
| 2 | Resolved | `0x94829d6d…ba01caea36` | 14 |
| 2 | requestAppeal(student) | `0xf0916f48…059b866` | 15 |
| 2 | reopen(staff) | `0xa8533bbe…39a510e862` | 16 |
| 3 | submit(student,Library "Library reading-room lights flicker…") | `0x25f2ec4d…cf2e87` | 17 |
| 3 | UnderReview | `0xc19b95cf…00c846ebc` | 18 |
| 3 | Resolved | `0xcbe1f599…0f7012fb6` | 19 |
| 3 | requestAppeal(student) | `0x8e7de3f5…277a6a1805` | 20 |
| 3 | reporter updateStatus → **EXPECTED revert `AccessControlUnauthorizedAccount(0x3C44…293BC, 0x5620…0543)`** (STAFF_ROLE hash; data `0xe2517d…`) | — | — |

Finals: #1 status **3 (Closed)**, appeal false, assignee staff, cat 1, hash `0xf6a9…`;
#2 status **1 (UnderReview)**, appeal false, no assignee, cat 2; #3 status **2 (Resolved)**,
appeal **true**, no assignee, cat 3. Full hashes in `seed-state-v3.json`.

Smoke (unmodified `node scripts/smoke-local.mjs`, per-id asserts, later ids): **SMOKE OK twice** —
headless run (total before 3 → submitted id 4, blocks 21–30) and live figure run
(total before 4 → submitted id 5, blocks 31–40,
`close blocked by appeal: true, stranger blocked: true`,
`timeline events { submitted: 1, status: 5, remarks: 2, assignee: 1, appeals: 1 }`).
Final head **40**, totalComplaints **5** (id4/id5 both status 3).

## STEP 3 — figures (each a fresh WT window, tight-cropped, prompt visible)

- `fig08-smoke-local.png` (1650x700) + `.txt`: live figure smoke run — id 5, **SMOKE OK**.
  `.txt` = genuine `Tee-Object` output converted UTF-16 → UTF-8, content identical.
- `fig20-receipt.png` (1650x310) + `.txt`: receipt of complaint-#1 submit tx —
  hash `0x0c30…`, **block 2**, **status 1**, from student, to registry. No null lines
  (receipt script prints only hash/block/status/from/to).
- `fig21-getComplaint.png` (1650x380) + `.txt`: `getComplaint(1)` — status `3 (Closed)`,
  category 1, reporter/assignee, appeal false, contentHash `0xf6a9…`.
- `revert-close-appeal.txt`: exact `AppealPending(1)` text + `0xbe7ab9…0001` data.
- `revert-student-update.txt`: exact `AccessControlUnauthorizedAccount(…)` text + `0xe2517d…` data.
- All PNGs eyeballed: output + prompt visible, no tofu. Crops are pure pixel crops.

## Substitutions

- Capture transport only: PrintWindow instead of screen grab (locked workstation); crops are
  pure crops. No chain/seed/smoke logic substituted — all txs ran for real, figures are live.
- Reverting txs have no tx hash (Hardhat rejects them pre-mine); revert "hash" = revert-data payload.

## What remains unverified (this lane)

- Sepolia deployment + Etherscan badge; live-network behavior.
- Browser/app figures (sibling lanes); no `.env` change made in this lane.
- v2 `docs/report-figures/` kept as untouched backup.
