# Plan gap analysis — grievance process and data protection

> **Scope update (4 Dec 2026):** This review examined the expanded draft as a potential real grievance workflow. The revised seminar plan now fixes a synthetic-only boundary, a same-browser text store, the Ethers/events read model, a small role-gated state machine, and a rehearsed Remix fallback. The production-process, identity, retention, and privacy recommendations below remain future requirements if the project moves beyond a seminar prototype; they are not implementation tasks for this plan.

## Executive assessment

The revised core plan is a coherent planning baseline for the seminar demo. It resolves the earlier stack and history contradictions, defines what `Closed` means for this demo, and commits to fictional records in same-browser storage. It is not a production grievance service. The original case handout and grading rubric are still absent from this directory, so the plan maps only to the user-provided requirement; compare against the official handout before implementation if it becomes available.

One known demo tradeoff remains: the staff list queries public submission events, which links reporter wallets to complaint IDs. This is acceptable only for synthetic records and must not be carried into a real intake flow. Before Sepolia rehearsal, confirm the RPC provider, account roles, wallet network, and available test ETH; faucet availability and terms change.

### Priority summary

| Status | Finding | Practical consequence |
|---|---|---|
| Outstanding input | Original assignment/case handout and grading rubric are absent | Current acceptance criteria derive from the user-provided base requirement; map the official rubric before implementation if available. |
| Resolved for demo | Synthetic text storage, wallet disclosure, lifecycle, Ethers-only UI, event-based history, and Remix fallback are now explicit | These decisions define the planned prototype and should not be expanded without a rubric reason. |
| Operational preflight | RPC, Sepolia roles, network selection, test ETH, and backup evidence still need rehearsal | Confirm near the demo; providers and faucets can change or fail. |
| Production-only blocker | Institutional identity, confidential shared storage, data retention/deletion, SGRC routing, appeal handling, and privacy/security approval are not designed | Do not use this seminar DApp for real complaints. |

## Technical and delivery gaps

### 1. The original assignment is unavailable; the demo boundary is fixed from the user's brief

The research document summarizes “Case 9” and evaluator expectations, but the workspace does not include the original case handout, rubric, or official seminar brief. The revised plan handles this by implementing only the base requirement supplied in the conversation and recording the missing handout as an assumption. If the official brief becomes available, map its rubric items to visible acceptance criteria before implementation; do not treat the earlier research survey as a hidden requirements list.

The institutional context matters even for a prototype. BMSIT&M’s official [College Internal Complaint Committee page](https://bmsit.ac.in/college-internal-complaint-committee.php) links to its student Grievance Portal and describes a separate confidentiality-sensitive committee. The [SC/ST Grievance Cell form](https://projects.bmsit.ac.in/grievance) asks for a USN/employee ID, name, phone, email and complaint text. This does not establish the complete current grievance policy, but it confirms that real records can contain identifying or specially handled material and that existing channels exist. The Sepolia demo must use fictional records and say it is not an official intake portal. The report’s UGC and privacy section covers the production boundary in more detail.

### 2. The off-chain data path is defined for the demo; production storage remains unresolved

The revised plan now chooses `bytes32 contentHash` on-chain and synthetic complaint text in browser `localStorage`, keyed by chain, contract, and complaint ID. This is sufficient to demonstrate a same-browser flow with switched wallets, but it is not shared storage: staff on another device cannot retrieve the text. The contract cannot tell whether an arbitrary submitted digest came from fictional text; the UI notice and demo protocol carry that constraint. This is not suitable for actual complaints.

For production, decide whether an institution-managed API/database or another approved private store is appropriate. Specify who uploads and retrieves records, identity-to-case mapping, access control, attachment handling, failure recovery, and retention/deletion. If a pinning provider is ever considered, credentials must stay out of the Vite bundle; never put an upload JWT or deployer key in a `VITE_*` value.

For the demo, the spec now hashes the exact UTF-8 bytes entered by the user with no JSON normalization or attachment handling, then checks the local copy against that digest. This is an integrity consistency check for synthetic data, not a privacy mechanism. A production commitment would need a separate decision about canonical record versions, attachments, encryption, and any secret salt; a public salt does not hide predictable content.

IPFS does not supply confidentiality by itself. Its official docs say content and CID/provider metadata are public unless the content is encrypted, and pinning is about persistence rather than access control or guaranteed availability ([IPFS privacy](https://docs.ipfs.tech/concepts/privacy-and-encryption/), [IPFS persistence](https://docs.ipfs.tech/concepts/persistence/)). A CID on a public event is a durable pointer. Encryption would still leave public metadata and requires an explicit key lifecycle, recipient authorization, key rotation/revocation, backups, and retention/deletion handling.

### 3. “Anonymous hash-only” conflicts with the proposed public events

The superseded draft planned `reporter`, category, assignee and more public event data. The core plan retains a reporter address, digest, timestamps and events for the demo. A direct EOA transaction exposes its sender address; a content hash does not make it anonymous, and predictable low-entropy text may be guessed offline. The current UI must tell participants to use fictional inputs only.

The current plan correctly removes the “anonymous hash-only” claim. For the seminar, use synthetic cases and state that wallet addresses and reporter-to-case event links are public. For a real pilot, get institutional/privacy review before deciding whether to use institutional authentication plus a private case store, a relayer, a permissioned chain, or no public chain. A plain wallet signature is proof of key control, not proof that the signer is an enrolled student or authorized staff member.

### 4. The earlier drafts conflicted on workflow; the core plan now chooses one demo state model

The superseded drafts alternated among `Pending`, `UnderReview`, `InProgress`, `Resolved`, `Rejected`, `Closed` and `Reopened`. The core plan now chooses `Pending → UnderReview → Resolved → Closed`, with staff-only updates/close; close means staff marks a resolved demo case administratively complete. Reopen, SLA, appeals, and reason fields are excluded from the seminar implementation.

The current spec contains the demo transition table and states that `Closed` is not a student acknowledgement or a statutory appeal outcome. If production is ever considered, replace this small state machine with the institution's approved process; an on-chain status must not imply an SGRC decision or replace an appeal route.

The core plan grants `DEFAULT_ADMIN_ROLE` to an initial admin and `STAFF_ROLE` to a separate initial staff address; the admin can grant/revoke staff. This simple single-admin model is a demo limit. Staff identity verification, key rotation/recovery, multisig, and timelocks are future production governance decisions, not features in this plan. There are no ETH transfers or external calls that would justify adding `ReentrancyGuard` here.

The earlier survey proposed address-based rate limits and per-category caps. The core plan excludes them: anyone can create multiple addresses, so a wallet quota would not establish student identity or reliable Sybil resistance, while a one-active-case rule could block legitimate follow-ups.

### 5. The earlier Ethers/RainbowKit and event/history interfaces conflicted; the core plan resolves them

The superseded draft mixed RainbowKit's `wagmi`/`viem` setup ([RainbowKit installation](https://rainbowkit.com/docs/installation)) with an Ethers v6 frontend. The core plan has removed RainbowKit and uses Ethers end to end, backed by Hardhat's official Ethers/Mocha toolbox ([Hardhat Ethers toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers)).

The superseded draft also expected both event-based history and a Solidity `getHistory()` view. Ethereum documentation explicitly lists events as **not accessible on-chain** ([data storage strategies](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/)). The core plan removes `getHistory()` and queries `ComplaintSubmitted` / `StatusUpdated` logs off-chain; current state stays in `getComplaint`.

Likewise, a contract cannot autonomously send a transaction when an SLA timer expires. Either make escalation an explicitly callable, time-checked and idempotent function, or define the external scheduler/automation service, its cost, supported network and failure mode. Chainlink’s current documentation says the old Automation v1.x service sunset in 2026, so the plan must verify the replacement actually available on its target network before promising automatic escalation ([Chainlink Automation](https://docs.chain.link/chainlink-automation/introduction)).

### 6. The earlier Hardhat 3 draft had stale setup steps; the core plan corrects them

The superseded plan listed `hardhat.config.js`, a generic “toolbox,” and `npx hardhat coverage`. The core plan now specifies Node.js 22.13.0 or later, ESM, `hardhat.config.ts`, the official Ethers/Mocha toolbox, and `npx hardhat test --coverage` ([Hardhat getting started](https://hardhat.org/docs/getting-started), [toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers), [coverage](https://hardhat.org/docs/reference/edr-simulated-networks)). Exact compatible package versions and the lockfile remain an implementation-time task; verify the selected Hardhat, toolbox, Ignition, and compiler versions together.

The core plan pins exact versions and commits lockfiles when implementation starts, keeps secrets out of `VITE_*`, and uses separate deployment/frontend configuration. It requires behavioral transition assertions rather than a coverage target. Keep deployer credentials in a local environment or supported keystore, never in browser code.

### 7. Rehearsal still needs end-to-end acceptance evidence

The core plan includes constructor validation, admin grant/revoke, role rejection, all three allowed status steps, invalid transitions, public reads, event assertions, wrong-network writes, local-text digest mismatch/missing cases, transaction states, and event-query failure fallback. It intentionally does not include pause, rate limits, categories, reopen, or cross-device retrieval. Before the live demo, rehearse wallet cancellation, RPC failure, insufficient test ETH, and the actual staff event-list/Track-by-ID path; the plan's UI checks are manual rather than browser automation.

For this demo, the planned path is submit → public track → unauthorized update rejection → staff `UnderReview` → `Resolved` → `Closed`, with verified source, address/transaction links, chain ID, deployment manifest, and screenshots or recording. A Slither scan is optional stretch work; it is not an audit or proof of security.

### 8. The core plan now separates deployment and fallback records

The superseded plan treated Hardhat Sepolia, Remix, local Hardhat, an Anvil fork, and screenshots as interchangeable. The core plan now keeps separate Hardhat, Remix, and localhost manifests and labels local simulation separately. Confirm the active frontend address after switching to the Remix fallback; never let a fallback address silently replace the primary deployment.

The Ethereum Foundation describes Sepolia as the recommended testnet for app development, but it is still a public test network, not a production privacy or service guarantee ([Ethereum networks](https://ethereum.org/developers/docs/networks/)). Recheck faucet amounts and eligibility on the actual rehearsal day; the fixed amounts and account requirements in lane 10 are volatile. Also resolve the schedule: the plan is dated **4 December 2026**, while its own research says the SDP runs **3–5 December 2026**. “Deploy night before” has already passed on the plan’s date. If this is still the active demo, replace the three-day sequence with the actual remaining time and choose a smaller vertical slice.

## Research quality and missing evidence

The historical survey includes secondary/community sources for technical and quantitative claims (for example gas savings, framework speed rankings, IPFS CID packing, and faucet terms). The revised core plan no longer relies on those claims and links primary docs for the chosen Hardhat, Remix, Ethereum, OpenZeppelin, and UGC decisions. Before implementation, recheck package/provider documentation and use a repo only after inspecting its current source and license.

Specific claims to remove or substantiate before they become requirements:

- Fixed Sepolia faucet amounts, intervals and mainnet-balance prerequisites; they change and are not a stable architecture input.
- The blanket “~10x cheaper” event/storage comparison and “~65% saving” for `bytes32` versus CID strings; storage gas depends on the exact write pattern and events are not functionally equivalent to contract-readable storage.
- Framework star counts, compile-speed ratios, “safest for most projects,” and “demo tactics” rankings; these are weak reasons to lock a toolchain for this team.
- EIP-712, private order flow, commit-reveal, multisig/timelock and “anonymous mode” mitigations that have no corresponding feature, threat scenario or verification task in the build plan.

The research record is dated 4 December 2026. Recheck provider, package-version, API-key, and faucet requirements immediately before implementation because those details can change.

## Remaining decisions if scope changes beyond the base seminar demo

1. The official case handout and rubric are absent; compare them with this plan if available before implementation.
2. Any real pilot needs written institutional approval, a verified student/staff identity model, and an approved SGRC/Ombudsperson route.
3. Any real pilot needs confidential shared storage, access rules, retention/deletion, incident handling, and a privacy/security review.
4. Specialised or sensitive complaints must route through designated institutional channels rather than this public demo workflow.
5. Reassess public-chain suitability and applicable data-protection obligations before processing any real personal data; a permissioned chain alone does not establish compliance.

## India HEI grievance and privacy gaps (research date: 4 December 2026)

### Scope and assumptions

This section reviews the proposed BMS Samadhan demo as a potential student-grievance intake/status tool in India. It is not legal advice and does not determine BMSIT&M's affiliation, its existing SGRC/Ombudsperson arrangements, or whether a particular complaint is governed by a specialised process. Those facts must be confirmed with the institution and university before any production use.

### 1. The DApp cannot replace the statutory grievance process

The [UGC (Redressal of Grievances of Students) Regulations, 2023](https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf) apply to universities, deemed universities and HEIs affiliated to a university (Reg. 1); they are already in force. They require each institution to have one or more Student Grievance Redressal Committees (SGRCs), including prescribed membership, representation, quorum, and natural-justice process (Reg. 5). The SGRC should send its report/recommendations to the competent authority and the student **preferably within 15 working days**, and the student can appeal to the university Ombudsperson within 15 days (Reg. 5(viii)–(ix)).

The Regulations separately require an **online portal** where an aggrieved student can apply. On receipt, the institution must refer the complaint with its comments to the appropriate SGRC within **15 days**; the SGRC must set and communicate a hearing date; a student may appear or authorise a representative; the Ombudsperson is to endeavour to resolve an appeal in **30 days** (Regs. 7–8). The institution must prominently publish the SGRC and Ombudsperson information, and must comply with Ombudsperson recommendations (Regs. 8–9). UGC can impose significant institutional consequences for non-compliance (Reg. 10).

**Gap / required product boundary:** describe the product as a *supplementary case-intake and tamper-evident audit tool*, not the grievance authority. Add an institution-configured workflow: authenticated intake; routing to the actual SGRC; assignment/recusal and hearing scheduling; off-chain reasoned recommendation/order; student-visible delivery and an appeal/escalation path to the university Ombudsperson; timers for the 15-working-day and 30-day targets. Do not let a `STAFF_ROLE` blockchain status update purport to be the SGRC decision or Ombudsperson order.

**Scope gap:** the 2023 definition lists particular admissions, fee, scholarship, examination, facilities, evaluation and refund grievances. It does not make a generic public blockchain the universal resolution channel. The existing UGC catalogue also separately lists the [sexual-harassment regulations](https://www.ugc.gov.in/regulations/UGC_Regulations_Student_Centric) and [anti-ragging regulations](https://www.ugc.gov.in/regulations/UGC_Regulations_Student_Centric). Route allegations in those categories immediately to the institution's designated confidential/legal process; do not put their narrative, evidence, identities, or public status trail in this DApp without specialist review.

### 2. DPDP status as of the research date

The [Digital Personal Data Protection Act, 2023](https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf) defines personal data broadly as data about an identifiable individual and processing to include collection, storage, retrieval, sharing, erasure and destruction. The institution would ordinarily determine the purposes and means of complaint processing and therefore be the Data Fiduciary; hosting, pinning, analytics, email and identity suppliers may be Data Processors and require valid contracts (s. 8).

The Act and final [DPDP Rules, 2025](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025) were notified on 13 November 2025, but the [official commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) phases the operative provisions. On 4 December 2026, the principal obligations relevant to ordinary complaint processing — Act ss. 3–17, including notice, consent/legitimate use, security, retention, children and rights — and Rules 3 and 5–16 are scheduled for **18 months after notification (13 May 2027)**. The plan should be designed to meet them now; this is a deployment-timing uncertainty to re-check before launch.

### 3. Immutable-ledger/IPFS design risks and required controls

* A wallet address, CID, hash/commitment, timestamp, category, event, or the linkage between them can be personal data if it identifies an individual directly or in context. There is no cited DPDP regulator/court ruling specifically deciding the status of Ethereum addresses, CIDs or salted hashes in a college grievance system. Treat them as potentially personal data. A CID that points to plaintext complaint content, or an unsalted hash of predictable student data, is particularly unsafe.
* Under the forthcoming Act provisions, processing needs a lawful purpose and a documented applicable basis, including consent or a specified legitimate use, with notice and rights handling as applicable. The Act also requires reasonable security safeguards, an effective data-principal grievance mechanism, correction/erasure, and erasure on consent withdrawal or when the purpose is no longer served unless retention is legally necessary (ss. 4–8, 11–13). An immutable public Sepolia record cannot be corrected or erased. “No PII on-chain” is necessary but alone does not resolve this conflict.
* Keep **all** identity, complaint text, attachments, staff remarks, SGRC material and key-to-person mapping off-chain in an access-controlled institutional store. Do not use public IPFS/Pinata for plaintext or merely client-side-encrypted complaint packages where keys could later be exposed; if IPFS is retained, use encrypted objects, per-case keys held off-chain, strict authorised-recipient access, pin/replica inventory, key destruction and a documented retention/deletion schedule. Store only a randomly salted commitment or opaque case reference on-chain after a privacy review; avoid the raw CID and public reporter address where feasible.
* Preserve evidential integrity without publishing content: retain versioned, encrypted evidence off-chain; anchor only a non-reversible commitment and minimal event identifier; issue a corrected/superseding off-chain record rather than overwriting history. Document that blockchain anchors are not themselves the authoritative copy of a student record.
* Build a data-rights and breach runbook now: privacy notice and purpose limitation; consent/withdrawal capture where consent is the chosen ground; request handling for access/correction/erasure; processor contracts; role separation and access logs; incident detection/notification. The Rules specify encryption/obfuscation/masking or virtual tokens, access controls, and logging/monitoring among minimum reasonable safeguards once effective ([Rules 2025, r. 6](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)).
* Students under 18 are “children” under the Act. Before processing a child’s personal data, the Act requires verifiable parental/guardian consent; the Rules prescribe technical/organisational measures and adult verification. Do not rely on a wallet signature as parental consent. Confirm whether the institution will exclude under-18 users from the pilot or implement the required verified-consent route.

### Decision for the seminar plan

For the Sepolia demonstration, state explicitly that it uses synthetic test records and is **not a production grievance portal**. The minimal staff list uses public submission logs and therefore reveals reporter-to-case links; accept that only for fictional demo data. Production discovery must obtain written institutional approval, identify the university's SGRC/Ombudsperson and specialised complaint channels, document the applicable lawful basis and retention schedule, and complete a privacy/security review. Reassess whether a public chain is suitable; a permissioned or non-public architecture may be considered, but it does not by itself establish compliance.
