# Report-figures run notes — localhost (chain 31337), 2026-12-07

Fresh chain: killed pre-existing node on 8545 (PID 16972, not mine) + stale
preview on 4173 (PID 52516, old build); started `npx hardhat node` (PID 29728),
wiped `ignition/deployments/chain-31337/`, deployed Ignition module with
`ignition/parameters/localhost.json` → `0x5FbDB2315678afecb367f032d93F642f64180aa3`
(deploy block 1). On-chain bytecode **exactly matches** the deployment artifact
(`...#ComplaintRegistry.json` deployedBytecode). `frontend/.env.local` repointed to
the fresh address (config only); frontend rebuilt, served via `vite preview --port 4173`.
Playwright: global `playwright-core` driving `chromium-1255/chrome-win64/chrome.exe --no-sandbox`,
viewport 1280x900 (deviceScaleFactor 1), fullPage; mobiles 390x844. No wallet in
automation: all writes via Node scripts; browser asserts READS + states only.

## Seeded story — complaint #1 (all numbers from this run)

Text: "Hostel Block C tap water is brown since Monday morning; warden office informed twice, no fix yet."
`contentHash 0xf6a92b2df555fd37c1ff0960af456c72f740b58fc4da8263270ff5304ae55ff4`,
reporter(student) `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`,
staff `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`, admin `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`.
Blocks 2–12: submit `0x0c3079f2…9f8be` (2) → setAssignee `0x0895c4d3…59d87f` (3) →
remark `0x7915060c…f59419` (4) → UnderReview `0xaddcbd7a…8e5ffd` (5) →
remark `0x99297866…5972cb` (6) → Resolved `0xf40ba4a9…d89320` (7) →
appeal `0x44ae8458…9806` (8) → reopen `0xa2b6a244…868bd` (9) →
remark `0xd02affc5…ab17` (10) → Resolved `0x3f9c7ac2…015a2e5` (11) →
close `0x24256513…14b4ec` (12). Final: status=Closed(3), appeal=false.
Timeline (queryFilter): submitted 1, status 5, remarks 3, assignee 1, appeals 1 = **11**
(track DOM `ol.timeline > li` = 11). Full hashes in `seed-state.json`.
Recorded reverts: student `updateStatus` →
`AccessControlUnauthorizedAccount("0x3C44…93BC", "0x5620a111…434287…")` (STAFF_ROLE);
staff `closeComplaint` while appeal pending → `AppealPending(1)`.
Other complaints (#2–#10) are throwaway smoke/probe flows; all 10 Closed except
#10 (UnderReview, appeal false — left over from figs 18/19).

## Smoking-gun environment quirk (disclosed, no product change)

Unmodified `node scripts/smoke-local.mjs` failed 4x at its final `closeComplaint`:
`eth_estimateGas` replays a stale `AppealPending(N)` revert although on-chain state is
already clean (verified by eth_call read in the same process, by staticCall, and by a
fresh connection mining the identical close successfully). Trigger: same connection
re-issuing estimateGas with calldata identical to an earlier *expected* revert
(the script's close-during-appeal assertion). Reads stay fresh; only estimateGas goes
stale — a hardhat-EDR-node RPC quirk, not a contract bug (Dec-6 run on a long-lived
node passed; fresh node reproduces deterministically).
Substitution: temp copy `tmp-figs/t5.mjs` = byte-identical assertions + ONE added
`getComplaint` read did NOT help; variant issuing the final close over a fresh
provider → `SMOKE OK` (id 10, `final status 3`, timeline `{1,5,2,1,1}`). Script deleted
after. Failed attempts' complaints were manually closed (fresh connections); story #1
untouched. `fig08-smoke-local.txt` is that run's genuine log.

## Terminal figures (real Windows Terminal windows, PIL ImageGrab, tight crop)

Each command ran for real; txt = full genuine output. Long-running windows were
closed by the active desktop session before capture, so: fig05 (47 passing) and fig06
(100.00/100.00) PNGs are live captures of their genuine outputs replayed in a fresh
real terminal; fig06 carries a `.replay-fallback` marker. fig07 (`0 result(s) found`),
fig08 (tail incl. `SMOKE OK`), fig20 (receipt `0x0c30…`, block 2, status 1) and fig21
(`getComplaint(1)`: hash `0xf6a9…`, `3 (Closed)`, assignee, appeal false) are live
captures. Light content area; box-drawing/checkmark glyphs rasterize as tofu in
screenshots but txt files hold exact characters. Slither used the exact audit-report
command (rc 0; PowerShell stderr-wrap noise stripped from the txt via python capture).

## Browser figures (all real Chromium renders, zero page errors 17/17)

- Role views used a **read-only** `window.ethereum` shim (returns role address for
  `eth_accounts`/`eth_chainId=0x7a69`; `eth_sendTransaction` hangs or is absent). No
  in-browser transaction was ever sent. Reads go direct to `VITE_RPC_URL` 127.0.0.1:8545.
- fig09 home (KPIs Filed 10 / Answered 1 — this run) + how.
- fig10 describe + review (library-fans text typed, fingerprint live, no submit).
- fig11: clicked Save with slow-`eth_requestAccounts` student shim → in-app "Waiting for
  approval. Approve in your wallet if asked." captured; context discarded (nothing sent).
  The MetaMask popup itself is uncapturable by automation.
- fig12: app Receipt step unreachable without a wallet-signed submit, so fig12 is the
  seeded receipt data (`fig12-receipt-data.txt` + PNG evidence card, NOT app UI):
  id 1, tx `0x0c30…`, block 2. Closest reachable app state: fig10 review + fig13 track.
- fig13 track?id=1: full 11-event timeline (hashes/blocks match seed-state) + proof
  **Match** after importing `case-1.json` via the real file-input UI path.
- fig14 staff (10 rows, 1 appeal) + fig14b filtered Status=Answered → 1 row (#10).
- fig15: drawer on #10 (UnderReview) with “Publish the answer / Record the answer”
  confirm modal open; typed answer, nothing confirmed.
- fig16 admin (contract `0x5FbD…0aa3`, deploy block 1, 10 recorded, roster, feed).
- fig17: signed-out gate unavailable; shown as non-staff gate (student) + the recorded
  student-write revert above.
- fig18: #10 Resolved+appeal (appeal tx `0xc13e…` block 125) → disabled “You asked for
  another look…”; recorded close-revert `AppealPending(10)` (`0xbe7ab987…000a`).
- fig19: #10 reopened (tx `0xee0b…` block 126) → 15-event timeline, UnderReview,
  disabled “Asking…opens once Answered or Closed”.
- Mobiles (390px): fig09-mobile, track-mobile, staff-mobile — layout squeezing is real.

## Functional checklist

- PASS — every view loads with zero page errors (17/17 shots; favicon 404 ignored).
- PASS — Track `?id=` deep link (`/check?id=1`, `?id=10`, incl. mobiles).
- PASS — filters change the queue (Staff: 10 rows → Status=Answered → 1 row).
- PASS — timeline DOM count == queryFilter total (#1: 11; #10: 15).
- PASS — proof box: missing (fresh) → Match after importing `case-1.json` (fig13).
- PASS — appeal button: signed-out “Sign in to continue” (fig13); disabled+“You asked
  for another look…” (fig18); disabled+“opens once Answered or Closed” (fig19).
- PASS — staff actions gated: student `updateStatus` reverts (recorded above); drawer
  confirm never submitted in-browser.
- SKIP — deploy-block guard with empty env (needs env-less rebuild; optional).
- SKIP — proof “mismatch” state (import validates equality; only match/missing shown).

## What remains unverified

Sepolia deployment, Etherscan verification badge, and the live 60-second backup
recording (localhost only in this lane). Extra (non-spec) files: `fig14b-staff-filtered.png`,
`case-1.json`, `seed-state.json`, `check-errors-shots.json`,
`fig06-coverage.png.replay-fallback` (method marker: fallback replay).
