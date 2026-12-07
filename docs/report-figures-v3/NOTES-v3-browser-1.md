# Report-figures v3 — browser lane B1 (NOTES-v3-browser-1)

Date: 2026-12-07. Output dir: `docs/report-figures-v3/`. Lane B1 files (this lane only):
`fig09-home.png`, `fig09-how.png`, `fig10-submit-describe.png`, `fig10-submit-review.png`,
`fig11-submit-pending.png` (+ this NOTES file). Other files in this dir belong to sibling lanes — untouched.

## Setup (fix-forward; no product code changed)

- `frontend/.env.local` was already correct (CONTRACT_ADDRESS
  `0x5FbDB2315678afecb367f032d93F642f64180aa3`, CHAIN_ID 31337, DEPLOYMENT_BLOCK 1,
  RPC `http://127.0.0.1:8545`) — not modified. `dist/` already embeds the same address
  (verified via grep of `dist/assets`), so no rebuild was run.
- Served with `npx vite preview --port 4173` (own lane port; B2/B3 use 4174/4175).
  Chain at :8545 treated READ-ONLY: zero writes, zero seeding from this lane.
- Pre-shoot verify: `eth_getCode` at registry returns 10668 chars (matches
  NOTES-v3-chain artifact byte-length); head was block 20 = seed end (no smoke-tx blocks
  21–40 present on this chain instance, so Home shows the 3-complaint seed state).

## Capture method

Playwright-core (resolved from global `@playwright/mcp` install) driving
`C:/Users/athma/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe`,
headless, viewport 1280x900, deviceScaleFactor 1, fullPage screenshots.
Error listeners (pageerror, console-error, requestfailed, HTTP ≥ 400): **zero events**
(no favicon 404 either — `favicon.svg` ships in `dist/`). Temp script deleted after use.

## What each figure shows

- `fig09-home.png` (1280x2436): `/` home — hero, example complaint #1 timeline, "What
  happens next", "Who can see what", Google sign-in explainer, live "On this registry
  now" counters (3 Filed / 1 Being looked at / 1 Answered, read live from the seed chain).
  The faint horizontal rules in the hero column are page styling, identical to v2's fig09.
- `fig09-how.png` (1280x3035): `/how-it-works` — full guide (journey, sign-in, test coins,
  public-vs-device, stage diagram with reopen/appeal paths, limits, glossary), footer CTAs.
- `fig10-submit-describe.png` (1280x1621): `/report` Step 1 Describe — category
  **Facilities** selected, fictional library-lights text (151/1000 chars), live Keccak-256
  fingerprint `0x4933…12b5`, Continue button.
- `fig10-submit-review.png` (1280x1744): `/report` Step 2 Review after Continue — public-record
  card (Facilities, fingerprint `0x4933…12b5`, "Filed by: Your wallet address, once you sign
  in"), device-kept text quote, unchecked ack, "Sign in to file this complaint" panel with
  "Google sign-in is not set up for this deployment" notice, Back button.
- `fig11-submit-pending.png` (1280x1832): Review step with ack **checked** + Advanced wallet
  disclosure opened, showing "No browser wallet found". Sticky site header appears once
  mid-image — a fullPage stitching artifact, also present in v2's fig11.

## Substitution (one line)

fig11 substitutes the true post-confirm "Waiting for approval" pending state (v2 had a
funded in-browser wallet to click Save; headless here has no MetaMask/Google path, so the
real wallet popup is uncapturable) with the closest REAL app state: ack-checked Review +
the app's genuine no-wallet/sign-in gate, with no writes performed.

## Errors seen

None: zero page errors, zero failed requests, zero console errors across all five captures.

## Correction (lead retake)
- fig11 was re-captured after the lane finished: the lane's version had a clean render but the sticky site header was duplicated mid-page (Chromium fullPage + sticky artifact). Fix: scroll reset to 0 + .topbar{position:static} screenshot-only style, verified single header in pixels. The reshoot shows the same genuine Review + ack + no-wallet gate state; no MetaMask popup exists headless (documented substitution stands). Temp retake script deleted.
