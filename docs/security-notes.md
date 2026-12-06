# Security & honesty notes

Use these lines in the report, slides, and Q&A. They are deliberately conservative.

## What is on-chain vs off-chain

| Data | Where | Why |
|---|---|---|
| Complaint ID, reporter address, category, status, assignee, timestamps | On-chain (`Complaint` struct) | Public state and routing |
| `contentHash = keccak256(utf8(text))` | On-chain | Tamper evidence for the text |
| Complaint text | Browser `localStorage` (demo) | Avoids putting potentially identifying text on a public ledger |
| Staff remarks (≤500 bytes) + `noteHash` | On-chain event `RemarkAdded` | Institutional decisions must be legible and permanent for accountability |
| Full audit trail | Events (`ComplaintSubmitted`, `StatusUpdated`, `RemarkAdded`, `AssigneeSet`, `AppealRequested`) | Event-sourced, no unbounded on-chain history array |

## Claims we may make

- **Pseudonymous**: the reporter is a wallet address, not a name.
- **Tamper-evident**: changing the text breaks the on-chain hash.
- **Transparent**: anyone can read status and the event timeline without a wallet.
- **Role-controlled**: only `STAFF_ROLE` can change status, assign, remark, reopen, or close.
- **Selectively auditable**: every transition has an actor, timestamp, block, and transaction.
- **Role-safe**: the last admin cannot be removed or renounce; a non-zero assignee must hold `STAFF_ROLE`.

## Claims we must NOT make

- Not **anonymous** — the reporter address is public and linked to the case.
- Not **confidential** — staff remarks and all metadata are public; short complaint text is brute-forceable from its hash.
- Not **GDPR/DPDP-compliant** — the demo has no consent flow, erasure path, breach process, or Data Protection Board interaction.
- Not an **official BMSIT&M / UGC portal** — it does not implement SGRC, Ombudsperson, or statutory appeal timelines.
- Not **"the chain makes the complaint true"** — it only proves integrity and ordering.

## State machine

`Pending → UnderReview → Resolved → Closed`, with:
- `updateStatus`: only `Pending→UnderReview` and `UnderReview→Resolved`.
- `closeComplaint`: only `Resolved→Closed`, and **reverts if an appeal is pending**.
- `reopenComplaint`: `Resolved→UnderReview` or `Closed→UnderReview`; clears the appeal flag.
- `requestAppeal`: reporter only, `Resolved` or `Closed`, once; emits `AppealRequested`.
- `updateStatus(id, Closed)` always reverts; closing is a separate function.

`Closed` means staff marked the case administratively complete. It is not student acceptance, an SGRC determination, or the end of a statutory appeal.

## Known demo limits

- **Single-admin governance**: one `DEFAULT_ADMIN_ROLE`; no multisig or timelock. Admin is deliberately not `STAFF_ROLE` (separation of duties).
- **Browser-local text**: a different browser sees only the hash. Use Export/Import case file, or demo on one browser.
- **Hash is integrity, not secrecy**: `keccak256` of short text can be guessed. Production would salt the hash and still claim only unlinkability.
- **Public remarks**: staff must not type personal data into a remark.
- **Deployment block**: the frontend requires `VITE_DEPLOYMENT_BLOCK > 0`; querying from genesis is blocked to avoid `eth_getLogs` timeouts.
- **Free submission**: no stake or rate limit; a production system needs anti-spam and identity binding.

## Threat table (for the report)

| Threat | Mitigation in this demo |
|---|---|
| Unauthorized status change | `onlyRole(STAFF_ROLE)`; tested negative cases |
| Student closing their own case | `closeComplaint` is staff-only; `updateStatus(...,Closed)` reverts |
| Skipping states | explicit transition matrix; tested |
| Appeal ignored / case closed over objection | `closeComplaint` reverts while `appealRequested`; staff must reopen |
| Tampering with complaint text | `getComplaint` returns the stored `contentHash`; the frontend re-hashes local text off-chain and warns on mismatch (verification is off-chain, not in the contract) |
| Losing local text | on-chain status remains readable; Export/Import case file |
| Event-log query too wide | chunked `queryFilter` from deployment block; fail-fast if unset |
| Staff remark leaking PII | UI warning; 500-byte cap; demo data only |
| Removing the last admin and bricking role management | `revokeRole` / `renounceRole` revert `CannotRevokeLastAdmin` / `CannotRenounceLastAdmin` |
| Assigning a case to a non-staff address | `setAssignee` reverts `NotStaff(account)` unless `address(0)` (unassign) |
| Empty or oversized staff remark | `EmptyNote`; `NoteTooLong` above 500 bytes |
| Acting on an unknown complaint ID | `onlyExisting` modifier on every read and write |
| Granting a role to `address(0)` | `grantRole` reverts `ZeroAddress` |

## Audit evidence

- `npx hardhat test` → **47 passing**.
- `npx hardhat test --coverage` → **100.00% line / 100.00% statement**.
- Deterministic invariant test: 250 random actions incl. grant/revoke and submission spam, no illegal state reachable; student self-promotion never succeeds.
- Slither 0.11.6 → **0 findings** (102 detectors).
- Full report: [audit-report.md](audit-report.md).
