# Figure checklist — maps the requested 17 figures to files in this folder

Chain: local Hardhat, registry `0x5FbDB2315678afecb367f032d93F642f64180aa3`, deploy block 1.
Seed: #1 full story → Closed (blocks 2–12); #2 → UnderReview after reopen (12–16);
#3 → Resolved + appealRequested (17–20). Full hashes in `seed-state-v3.json`.

| # | Requested | File | Status |
|---|---|---|---|
| 5 | `npx hardhat test`, 47 passing | `fig05-hardhat-test.png/.txt` | OK — real WT capture |
| 6 | coverage 100/100 | `fig06-coverage.png/.txt` | OK — real WT capture |
| 7 | Slither 0 findings | `fig07-slither.png/.txt` | OK — real WT capture |
| 8 | smoke ending SMOKE OK | `fig08-smoke-local.png/.txt` | OK — real WT capture |
| 9 | Home + How-it-works | `fig09-home.png`, `fig09-how.png` | OK — real browser |
| 10 | Submit Describe + Review | `fig10-submit-describe.png`, `fig10-submit-review.png` | OK — real browser |
| 11 | MetaMask popup while pending | `fig11-submit-pending.png` | SUBSTITUTION — the real popup is uncapturable headless; figure shows the app's genuine ack-checked Review + no-wallet gate. Sticky-header duplication from the first capture was fixed by scroll-reset + static header (verified single header in pixels). |
| 12 | Receipt with ID + QR | `fig12-receipt.png` | SUBSTITUTION — wallet-signed receipt unreachable headless; figure shows real Review (live fingerprint) + a seeded receipt card built from real submit values (block 2), explicitly labelled seeded. QR: the app's receipt QR links `?id=1`; the QR itself is only rendered post-signature — the seeded card carries the same link text. |
| 13 | Track timeline + proof + appeal button | `fig13-track.png` | OK — real browser, 11-event timeline, proof Match, disabled appeal button with honest reason |
| 14 | Staff dashboard | `fig14-staff.png` | OK — real KPIs/filters/table |
| 15 | Case drawer + note + modal | `fig15-staff-note-confirm.png` | OK — modal opened pre-write, nothing signed |
| 16 | Admin console | `fig16-admin-console.png` | OK — real roster/feed |
| 17 | Non-staff revert | `fig17-nonstaff-gate.png` + `revert-student-update.txt` | OK — app denial + real `AccessControlUnauthorizedAccount` text |
| 18 | Appeal-pending + close revert | `fig18-track-appeal-pending.png` + `revert-close-appeal.txt` | OK — real chip + real `AppealPending(1)` text |
| 19 | Reopened UnderReview timeline | `fig19-track-reopened.png` | OK — real 5-event timeline |
| 20 | Tx hash + block + status | `fig20-receipt.png/.txt` | OK — real terminal print, submit #1 block 2 |
| 21 | getComplaint(1) read | `fig21-getComplaint.png/.txt` | OK — real terminal print, Closed |

Known deviations: fig11/fig12 are documented substitutions (no wallet in automation);
fig12's seeded card now shows the real on-chain reporter. Fig11 was re-captured by
the lead (temp script deleted); the NOTES-v3-browser-1.md correction is recorded there.
