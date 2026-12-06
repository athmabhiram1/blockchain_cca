# Report-figures run notes — localhost (chain 31337), 2026-12-06

Chain: `http://127.0.0.1:8545` already running (block 101 at start). Deployed bytecode at
`0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0` **exactly matches**
`ignition/deployments/chain-31337/artifacts/ComplaintRegistryModule#ComplaintRegistry.json`
deployedBytecode — **no redeploy**. Frontend served from `frontend/dist` (rebuilt) via
`vite preview --port 4173`. Playwright: `chromium-1255/chrome-win64/chrome.exe --no-sandbox`.

## Seeded story — complaint #12 (all numbers from this run)

Text: "Hostel Block C tap water is brown since Monday morning; warden office informed twice, no fix yet."
`contentHash 0xf6a92b2df555fd37c1ff0960af456c72f740b58fc4da8263270ff5304ae55ff4`,
reporter(student) `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`,
staff `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`.
Blocks 121–131: submit `0xeb5db27e…00cd` (121) → assignee (122) → remark (123) →
UnderReview (124) → remark (125) → Resolved (126) → appeal `0xcf85edac…09dc26` (127) →
reopen `0xe56876b0…5b0608` (128) → remark `0x4a30bc9c…4aa33e` (129) → Resolved (130) →
close `0x49a4f7651…330ec8790` (131). Final: status=Closed(3), appeal=false.
Timeline counts (queryFilter): submitted 1, status 5, remarks 3, assignee 1, appeals 1 = **11**.
Recorded reverts: student `updateStatus` →
`AccessControlUnauthorizedAccount("0x3C44…93BC", "0x5620a111…")`;
staff `closeComplaint` during appeal → `AppealPending(12)`.

## Chain hygiene (disclosed, not a product change)

Signer 3 (`0x90F7…b906`) held STAFF_ROLE from an earlier session, so the first
`smoke-local` run failed at its stranger-reopen assertion. Admin account 0 revoked it
(feed in fig16 shows "0x90F7…b906 was removed from staff"), then smoke re-ran clean:
id 11, `SMOKE OK`, timeline `{submitted:1,status:5,remarks:2,assignee:1,appeals:1}`.

## Substitutions (browser has no wallet; all writes via Node, reads only in-browser)

- Role-gated views used a **read-only** `window.ethereum` shim (returns an address for
  `eth_accounts`/`eth_chainId`; `eth_sendTransaction` hangs or is absent). No in-browser
  transaction was ever sent. This renders real role-gated READ states (KPIs, drawer, roster).
- fig11: in-app "Waiting for approval. Approve in your wallet if asked." captured after clicking
  Save (wallet shim delays `eth_requestAccounts`; send hangs, nothing sent, context discarded —
  no double submit). The MetaMask popup itself cannot be captured by automation.
- fig12: the in-app Receipt step is unreachable without a wallet-signed submit, so fig12 is the
  seeded receipt data (`fig12-receipt-data.txt` + PNG): id 12, tx `0xeb5db27e…00cd`, block 121.
- fig15: full-page capture; confirm modal ("Publish the answer… Record the answer") is at the
  bottom over the drawer — all required elements visible, nothing clicked after opening.
- fig17: signed-out gate unavailable; shown as non-staff signed-in gate ("This account is not
  staff") + the student-write revert above.
- Deploy-block guard with env missing: **skipped** (needs a rebuild with empty env; optional).
- Proof "mismatch" state: skipped (import validates equality; only match/missing shown).

## Functional checklist

- PASS — every view loads with zero page errors (12/12 shots; favicon 404 never appeared).
- PASS — Track `?id=` deep link (`/check?id=12` in figs 12/13/18/19 + mobile).
- PASS — filters change the queue (Staff: 12 rows → Status=Answered → 1 row).
- PASS — timeline DOM count (11 `ol.timeline > li`) == queryFilter total (11).
- PASS — proof box: missing (fresh) → Match after importing `case-12.json` (fig13).
- PASS — appeal button: disabled+“You asked for another look…” (appeal pending, fig18);
  disabled+“Asking…opens once Answered or Closed” (post-reopen UnderReview, fig19);
  signed-out “Sign in to continue” (fig13); enabled for reporter on Closed (student shim).
- PASS — staff actions gated: student `updateStatus` reverts (message above); drawer confirm
  never submitted in-browser.
- SKIP — deploy-block guard with env missing (see above).

## What remains unverified

Sepolia deployment, Etherscan verification badge, and the live 60-second backup recording
(localhost only in this lane). Extra (non-spec) files: `fig14b-staff-filtered.png`,
`case-12.json`, `seed-state.json`, `check-errors-*.json`.
