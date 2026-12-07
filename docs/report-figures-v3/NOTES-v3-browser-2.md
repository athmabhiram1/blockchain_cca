# Report-figures retake v3 — browser lane B2 (NOTES-v3-browser-2)

Date: 2026-12-07. Output dir: `docs/report-figures-v3/`. Files in this lane:
`fig12-receipt.png`, `fig13-track.png`, `fig14-staff.png` (+ this NOTES file).
No product code changes (PNG + this NOTES file only).

## Setup

- `frontend/.env.local` already correct (0x5FbD…0aa3 / 31337 / block 1 / :8545); no
  rebuild. Chain at :8545 verified READ-ONLY before capture: complaint #1 =
  Closed(3), reporter 0x3C44…293BC (Hardhat account 2), assignee staff
  0x7099…79C8, contentHash 0xf6a9…55ff4; totals = 3 complaints, block 20.
  No writes issued by this lane (no signer ever constructed).
- Served `frontend/dist` on own port via `npx vite preview --port 4174
  --strictPort --bypass-lock` (`--bypass-lock` only skips Vite's single-preview
  lock held by sibling lane's 4173 server; that server untouched).
- Chromium `.../ms-playwright/chromium-1255/chrome-win64/chrome.exe`, headless,
  viewport 1280x900, fullPage PNGs. Zero page errors / zero console errors on
  all three pages (favicon 404 not observed).
- Staff-gated views need a signed-in staff wallet; headless has none, so the
  harness injected a READ-ONLY `window.ethereum` shim presenting the real
  on-chain staff address 0x7099…79C8 for `eth_accounts`/`eth_chainId` only.
  Role check (`isStaff`) and all table/timeline data are live on-chain reads;
  no signing, no writes. Same context used for all three figs (header shows
  signed-in staff on each — that is the shim, not a live wallet session).

## Proof state (fig13)

- Import path (1) succeeded: rebuilt `case-1.json` (v1, chainId 31337, registry
  0x5FbD…0aa3, id 1, seed text c1) after node-side keccak re-check
  (`c1/c2/c3` all OK vs `seed-state-v3.json`). Imported through the REAL Track
  "Add my case file" UI: on-chain fingerprint check passed, success banner
  shown. Proof box = **"Match"** with the filing text quoted.
- Path (2) not needed: smoke text keccak ≠ complaint-#1 contentHash (NOMATCH),
  so it could never verify against #1 by design. No missing-state fallback.

## Per-fig truth

- `fig12-receipt.png` — REAL Step-2 Review state (form filled with complaint-#1
  seed text; live in-browser fingerprint = 0xf6a9…55ff4, identical to on-chain)
  PLUS one harness-injected "Filing receipt — reference values (seeded)" card
  showing complaint #1's REAL submit receipt from `seed-state-v3.json`
  (tx 0x0c30…f8be, block 2, #1, Hostel, Filed by 0x3C44…293BC = on-chain
  reporter re-verified via getComplaint(1) before capture, fingerprint
  0xf6a9…55ff4). SUBSTITUTION: the card is injected DOM labelled "seeded /
  not a live wallet receipt" because the wallet-signed receipt step is
  unreachable headless; everything else on the page is genuine app UI. NOTE:
  the REAL Review card's own "Filed by 0x7099…79C8" is genuine app behaviour —
  it shows the connected (staff-shim) wallet as filer, not the complaint
  record; only the seeded card carries the true reporter.
- `fig13-track.png` — Track view of complaint #1: Closed-by-office stamp,
  full audit timeline (10 on-chain events: 1 submit + 5 status + 2 remarks +
  1 assignee + 1 appeal; the story's "11th" step was the EXPECTED-REVERT close
  attempt, which never mines and correctly appears nowhere), proof box
  "Match", appeal section with disabled button + honest reason "Only the wallet
  that filed this complaint can ask for another look: 0x3C44…93BC" (shim is
  signed in as staff, not the reporter).
- `fig14-staff.png` — Staff dashboard, live data: KPI Received 0 / Being
  looked at 1 / Answered 1 / Waiting-over-48h 0 / Appeals waiting 1; attention
  banner (1 appeal); filters; table #3 (Answered + Appeal-pending flag,
  Unassigned) / #2 (Being looked at, Unassigned) / #1 (Closed by office,
  0x7099…79C8 "(you)"); Waiting column "0h" on all rows (seed is ~30 min old,
  so no Over-48h aging chip exists — honest current state).

## Temps / processes

- Temp capture scripts + `case-1.json` under `%TEMP%/opencode/figlane-b2/` deleted.
- Killed only own preview (port 4174); sibling previews and :8545 chain untouched.
