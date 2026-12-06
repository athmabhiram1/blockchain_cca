# Demo script — 5 minutes, live

Audience: seminar judges. Data: fictional only. Goal: prove a student complaint flows through a role-gated on-chain lifecycle with a public, tamper-evident audit trail — and that an appeal can reopen a resolved case.

## Pre-flight checklist

- [ ] Three wallets funded on Sepolia: **student** (plain), **staff** (`STAFF_ROLE`), **admin** (`DEFAULT_ADMIN_ROLE`, not staff)
- [ ] Seeded complaint **#1** already submitted and advanced, so the timeline is never empty
- [ ] Screenshots of each stage on standby; 60-second offline recording as backup
- [ ] `deployments/sepolia.json` present; know the live address
- [ ] Etherscan Sepolia contract page open, verified badge visible
- [ ] Frontend open, MetaMask on Sepolia (11155111)
- [ ] **Demo on one browser**, switching MetaMask accounts: `localStorage` is shared, so staff can read the student's text. If you must use two laptops, use **Export case file** on the receipt and **Import case file** on Staff.

## 0:00 — Problem + proof it's real (30s)

"College complaints disappear into registers and inboxes — no shared timeline, no proof of who changed what." Show the verified Etherscan Sepolia link. Point to the contract address; note anyone can read `getComplaint` with no wallet. One-line privacy boundary: only a `bytes32` hash, category, status, assignee, and timestamps are on-chain; text stays in this browser; fictional records only.

## 0:30 — Student submits (60s)

Switch to the **student** wallet. Type a clearly fictional complaint (e.g. "Library fan #3 makes noise, Block B, fictional"), choose a category, review the live hash, submit. Show the receipt: complaint ID, transaction, Etherscan link. Open `ComplaintSubmitted(id, reporter, category, contentHash, createdAt)` and read the ID back.

## 1:30 — Staff triages; non-staff reverts (60s)

Switch to **staff**. Open the Staff dashboard, filter to Pending, assign the case to yourself (the assignee must hold `STAFF_ROLE`), and move it to **UnderReview** with a short remark. Show `AssigneeSet`, `RemarkAdded`, and `StatusUpdated(0→1)` in the timeline. Switch to the **student** wallet and attempt the same update — show the revert (missing `STAFF_ROLE`). "Only staff can move a case; students submit, read, and appeal."

## 2:30 — Resolve, appeal, reopen, close (90s)

As **staff**, move to **Resolved** with a required resolution note. Switch to **student**, click **Appeal** — the case shows **Appeal pending** and the `AppealRequested` event appears. Switch back to **staff**: try to **Close** — it reverts with `AppealPending`. Say: "A pending appeal blocks closure." Then **Reopen** (Resolved→UnderReview), resolve again with a note, and **Close**. The timeline now shows the full loop with actor, time, block, and transaction for every step.

## 4:00 — Dashboard + wallet-less judge read (45s)

Show the staff dashboard: KPI strip (total, pending, under review, resolved, closed, aging >48h, average hours), status/category/appeal filters, search. Hand judges the wallet-less path: on Etherscan, **Read Contract → `getComplaint`**, enter the ID, query. Invite a judge to read the tuple. Mention the plaintext-to-hash mapping lives only in this browser; judges see hashes on-chain, not complaint text.

## 4:45 — Security + enterprise mapping (15s)

Three mappings: (1) **role-controlled updates** — `STAFF_ROLE`-gated transitions mirror ticket-system agent permissions; (2) **auditable transitions** — every state change and remark emits an event, an immutable audit log; (3) **hash-off-chain privacy** — only the digest is on-chain, preserving tamper evidence without bulk text. Honest limits: single-admin demo, reporter linkage is public (pseudonymous, not anonymous), staff remarks are intentionally public, and this is not an SGRC/statutory grievance system. Leave Etherscan up for questions.
