# Codex Plan: College Complaint Management DApp

**Plan date:** 6 December 2026  
**Status:** Planning only. No application files were changed; no build or tests were run.  
**Timebox:** Less than 48 hours remain. Use relative hours because the exact cutoff time is not in the workspace.

## Recommendation

Build a small, non-upgradeable complaint registry in Solidity with OpenZeppelin role checks, Hardhat 3 tests/deployment, and the existing React/Vite + Ethers frontend. Keep Remix ready as the compile/deploy fallback. Use Sepolia only after a live RPC, wallet, faucet, and explorer preflight; keep a local Hardhat deployment as the reliable demo fallback.

For this seminar demonstration, put only a content digest, reporter address, status, ID, and timestamps on-chain. Keep clearly fictional complaint text in same-browser storage. This demonstrates role-gated status changes and tamper-evident history without publishing complaint narratives. It does **not** provide cross-device staff access, privacy, student identity verification, or a real grievance service. Never accept real student or staff data.

The strongest immediate path to an evaluator-ready result is a verified contract, automated negative tests, a working staff view, a public status timeline, and a rehearsed five-minute demo. Add only the timeline and staff queue filter after all core checks pass. No feature set can guarantee a prize; this plan prioritizes evidence an industry security reviewer can inspect.

## Workspace audit

The directory already contains a partial frontend and substantial research/planning material; it is not a clean slate. Static inspection found:

| Present | Missing or stale |
|---|---|
| React/Vite frontend with Submit and Track views, Ethers contract helpers, local demo storage, deployment templates, demo script, Remix runbook, design/spec notes, and older research | frontend/src/main.jsx (referenced by index.html), frontend/src/views/StaffView.jsx (imported by App.jsx), Solidity contract, Hardhat config, root package manifest, contract tests, Git repository, real ABI export, deployment manifest, and verified deployment |
| Node 24.11.0 and npm 11.13.0 are installed | Frontend has no package lock; PowerShell may select the blocked npm.ps1 wrapper, so eventual build instructions should use npm.cmd and npx.cmd |
| frontend/package.json currently pins React 18.3.1, Ethers 6.13.4, Vite 5.4.8, and React plugin 4.3.4 | Vite 5.4.8 is outside the currently supported release lines and falls in a critical advisory’s affected range when the Vite dev server is exposed to the network |

The root README describes contract, test, and deployment files that are not present yet. The build tracker says coding lanes were dispatched, but their outputs are absent. Treat those documents as intended scope, not evidence that implementation is complete. The Dec 6 Remix-vs-Hardhat note calls the folder “docs-only”; that is inaccurate because the frontend scaffold exists.

The original case handout and grading rubric are not in this directory. Current acceptance criteria therefore come from the case description supplied in the conversation.

## Research method and limits

Research was current to 6 December 2026. I reviewed the existing design, core plan, research/gap notes, build tracker, demo script, Remix runbook, deployment templates, frontend manifests, and relevant source files. I used 27 distinct SERP-style searches through the MCP search service (system2_search_query), Context7 documentation lookups for Hardhat, OpenZeppelin Contracts, and Ethers, and four parallel reviews covering tooling, contract security, policy/privacy, and scope red-teaming. I also checked current local Node/npm versions and enumerated the workspace; I did not run the app or tests.

The searches focused on primary sources: official framework/library documentation, Ethereum specifications and network guidance, government/UGC materials, institutional pages, and first-party security advisories. The enabled tools exposed the MCP search service and Context7; no XNG connector was available. Search results did not provide reliable deduplicated retrieved/screened/included counts, so no PRISMA counts are claimed. This is an applied engineering review, not a formal academic systematic review. A surfaced grievance-management paper was not used to set the architecture because its abstract was not independently evaluated against the primary technical/legal sources.

### Search log

The exact search strings below were issued through the MCP search service. The connector did not return reliable inclusion counts.

| Area | Query |
|---|---|
| Tooling | site:hardhat.org/docs getting started Hardhat 3 testing coverage Ignition deployment Sepolia |
| Tooling | site:remix-ide.readthedocs.io contract testing deployment verification imports Remix IDE official |
| Network | site:ethereum.org developers Sepolia testnet application development Sepolia |
| Policy | site:ugc.gov.in 2023 Redressal of Grievances of Students Regulations SGRC 15 working days Ombudsperson |
| Network | Ethereum Sepolia testnet end of life September 30 2026 application developers current December 2026 replacement official |
| Network | site:ethereum.org/developers/docs/networks Sepolia end of life 2026 testnet Hoodi app development |
| Network | site:blog.ethereum.org Sepolia September 30 2026 end of life application tooling developers testnet |
| Network | Ethereum Sepolia testnet shutdown replacement late 2026 official update |
| Policy | site:bmsit.ac.in/cicc.php confidentiality proceedings Internal Complaint Committee grievance portal BMSIT |
| Privacy | site:meity.gov.in DPDP commencement notification 18 months November 13 2025 May 13 2027 Digital Personal Data Protection Act Rules |
| Privacy | site:docs.ipfs.tech concepts privacy encryption content public CID metadata privacy |
| Solidity | site:docs.soliditylang.org mapping default zero value unassigned keys mapping types |
| Wallet | site:eips.ethereum.org/EIPS/eip-1193 provider accountsChanged chainChanged event wallet errors |
| Frontend | site:docs.ethers.org/v6 BrowserProvider event provider Ethers v6 injected wallet queryFilter from block |
| Tooling | site:hardhat.org/docs testing mocha ethers tests Hardhat 3 coverage Ignition verify secrets keystore |
| Remix | site:remix-ide.readthedocs.io/en/latest security imports version pinning browser workspace storage IDE |
| Dependencies | site:github.com/advisories Vite 5.4.8 security advisory CVE 2025 |
| Dependencies | site:github.com/ethers-io/ethers.js/security/advisories ethers 6.13.4 vulnerability |
| Backend alternative | site:supabase.com/docs Row Level Security Auth users official documentation database security |
| Prior art | college complaint management blockchain decentralized complaint system limitations privacy storage research paper |
| Dependencies | GHSA-8g5g-mxqh-grgj Vite affected versions patched versions |
| Dependencies | GHSA-p4f5-76q4-ffq7 Vite affected versions 5.x security advisory |
| Dependencies | site:github.com/vitejs/vite/security/advisories 2026 Vite 5.4.x affected |
| Dependencies | Vite 5 latest supported release security support status 2026 |
| Solidity | Solidity latest stable release December 2026 official solc release github |
| Solidity | site:github.com/ethereum/solidity/releases Solidity 0.8.39 release |
| Solidity | site:docs.soliditylang.org/en/latest known bugs compiler Solidity 0.8.28 |

## Evidence synthesis and unresolved claims

| Claim or decision | Finding | Confidence / falsifier |
|---|---|---|
| Hardhat 3 should be primary and Remix the fallback | Current Hardhat docs support an Ethers/Mocha toolchain, coverage, and Ignition. Remix can compile/deploy quickly, but its browser workflow is more manual and workspace persistence must be managed. Local Node 24.11.0 removes the main runtime prerequisite risk. | **Moderate, 70–85%, L3 official docs plus environment check, survived adversarial review.** Falsify if Hardhat init, compile, and one test are not green by minute 45 and Remix can validate/deploy the same source faster. |
| Hash-only chain data plus local browser text is a complete complaint application | It is enough for a synthetic, same-browser seminar flow. Staff on another browser/device cannot read the complaint narrative. | **Contested as a product workflow; acceptable only under the explicit demo boundary.** Falsified if staff must review the submitted narrative from another device. A shared store then becomes required. |
| Sepolia is the right public network | Ethereum’s Networks page calls Sepolia the default app-development testnet. Another Ethereum development-networks page describes Hoodi as the long-term testnet; an earlier lifecycle notice listed a planned Sepolia end date, while later Foundation updates still schedule and report Sepolia upgrades. | **Unresolved lifecycle/documentation conflict.** Use Sepolia only if live RPC read, wallet connection, faucet funding, deployment, and explorer lookup succeed. Otherwise demo on local Hardhat and label it accurately; do not switch to Hoodi mid-build without a separate smoke check. |
| Existing frontend dependencies are safe to carry forward unchanged | Vite’s maintainers currently support newer lines. A first-party critical advisory affects Vite versions from 4.0.0 through 6.4.5 when the dev server is network-exposed. Existing Vite 5.4.8 is in that range. | **High confidence for the advisory’s stated range and condition.** Upgrade to a supported patched line before exposing the dev server or publishing; do not run vite --host with the current version. |
| Solidity 0.8.28 remains the right pinned compiler | It is the version in older notes, but Solidity 0.8.39 was released on 19 November 2026 and Solidity docs advise using the latest released compiler. | **Old pin superseded.** Pin 0.8.39, inspect the compiler bug list for this code path, and use the identical compiler/optimizer/EVM settings in Hardhat and Remix. |
| A public digest makes complaint data anonymous or confidential | False. Wallets, transactions, hashes, statuses, and event links are public; predictable text can be guessed. IPFS metadata is public, and content is not confidential unless separately encrypted. | **Refuted.** The demo must say “synthetic only” and never claim anonymity or confidentiality. |

### Contradictions that affect the plan

1. **Hardhat vs Remix:** Remix is faster for an initial manual transaction; Hardhat provides repeatable source-controlled tests and deployment. Node is already installed, so use Hardhat unless the minute-45 gate fails. Remix remains a real fallback, not a second maintained source.
2. **Sepolia lifecycle:** public guidance is inconsistent about Sepolia’s long-term status, although current Ethereum Foundation updates show Sepolia remains active. This does not justify risking a testnet switch inside a two-day build. The live preflight decides.
3. **Local storage vs shared complaint access:** localStorage makes a safe, low-setup demo possible, but cannot support real staff review across devices. This is a conscious demo constraint, not a resolved production design.

## Chosen architecture

### Components and data flow

1. A student enters fictional complaint text. The browser trims it once, hashes the exact stored UTF-8 string, and submits only the digest.
2. The contract allocates an ID and stores reporter, digest, current status, created time, and updated time. It emits a submission event.
3. The browser waits for the transaction receipt, reads the emitted ID, and stores the synthetic text in localStorage keyed by chain ID, contract address, and complaint ID.
4. A student or judge can look up status by ID without a wallet. If the same browser has the text and its recomputed digest matches, the UI can show that synthetic text; otherwise it still shows on-chain status and says local details are unavailable.
5. A staff wallet with STAFF_ROLE advances the case through allowed states. Each transition updates current contract storage and emits an event.
6. Track view reconstructs the timeline from events queried from the deployment block. The contract stores current status, not an unbounded duplicate history array.

### Contract model

- One non-upgradeable ComplaintRegistry; no contract-per-complaint factory, proxy, token, or external contract call.
- Use the current released Solidity compiler (0.8.39 as of this plan date), pin the exact OpenZeppelin Contracts 5.x patch, enable the optimizer with 200 runs, and explicitly target Cancun in both Hardhat and Remix. This preserves reproducible bytecode and avoids relying on differing IDE defaults.
- Use OpenZeppelin AccessControl with a public constant STAFF_ROLE. The constructor receives distinct, nonzero initial admin and staff addresses, grants DEFAULT_ADMIN_ROLE to the admin, and STAFF_ROLE to the staff address. The admin can grant/revoke staff; an admin address that does not also hold STAFF_ROLE cannot update a complaint.
- Use an enum: Pending → UnderReview → Resolved → Closed. Only staff can update. updateStatus permits Pending→UnderReview and UnderReview→Resolved. closeComplaint separately permits Resolved→Closed. No skipping, repeated, reverse, direct close via updateStatus, reopen, or rejection state.
- Start IDs at 1. Reject zero digest and invalid/nonexistent IDs. Since mapping entries default to zero values, getComplaint must validate existence explicitly (ID range or stored ID), not infer validity from the status enum.
- Emit ComplaintSubmitted(id, reporter, contentHash) and StatusUpdated(id, oldStatus, newStatus, actor). Keep the current record in storage for getComplaint; use logs for the browser timeline.
- Store no names, student IDs, emails, phone numbers, categories, narratives, attachments, staff notes, or resolution reasons on-chain. With no ETH transfers, Pausable and ReentrancyGuard add complexity without addressing a present attack path.

### Role and read permissions

| Action | Student/visitor | Staff | Admin |
|---|---:|---:|---:|
| Submit a synthetic complaint | Yes | Yes | Yes |
| Read a complaint by ID/status | Yes, no wallet needed | Yes | Yes |
| Update Pending/UnderReview state | No | Yes | Only if separately granted STAFF_ROLE |
| Close a Resolved case | No | Yes | Only if separately granted STAFF_ROLE |
| Grant/revoke STAFF_ROLE | No | No | Yes |

Wallet signatures prove control of an address only. They do not prove student enrollment or institutional staff authority.

### Storage decision

| Option | Benefit | Cost/risk | Decision |
|---|---|---|---|
| Full complaint text on-chain | Simplest staff access | Public, permanent, expensive, and inappropriate for grievance narratives | Reject |
| Digest on-chain + synthetic text in same-browser localStorage | Fits the existing scaffold and 48-hour timebox; shows integrity and public status transitions | No cross-device staff narrative access; data can be cleared; hashes and wallet links remain public | Choose for the seminar demonstration only |
| Shared off-chain database (for example, Supabase/Postgres) | Staff can review across devices; can support auth and row policies | Needs account/project setup, auth, RLS policy design/testing, secrets, privacy boundaries, and recovery for non-atomic database/chain writes | Future path if cross-device review is required; do not start unless a project is already provisioned and time remains after P0 |
| Public IPFS attachment/text | Content-addressed persistence | Public CIDs/metadata; encryption/key lifecycle and retention remain unsolved | Reject for this complaint demo |

## Build scope and acceptance criteria

### P0: required for a working, defensible demo

1. Initialize Git and establish package lockfile(s); use exact compatible dependency versions. Keep the existing frontend package separate unless there is a clear reason to restructure it.
2. Bootstrap a Hardhat 3 TypeScript + Mocha + Ethers project; do not accidentally accept the default Viem template. Use Node 24 already present and Windows npm.cmd/npx.cmd.
3. Add the registry contract with the interface above and an ABI export from Hardhat artifacts. The ABI currently in the frontend is not authoritative until compared with the compiled contract.
4. Write contract tests for ID allocation, zero digest, valid reads, nonexistent IDs, each legal transition, every illegal transition, unauthorized student/admin updates, close-before-resolve, repeated close, role grant/revoke, and event arguments.
5. Repair the frontend entry graph: add the missing main.jsx and StaffView.jsx, add a coherent stylesheet, and keep the existing Submit and Track components where they remain accurate.
6. Patch Vite before network-exposing the development server. The minimum known fix for the November 2026 advisory is Vite 6.4.6; use a supported patched release line, update the compatible React plugin, and commit a lockfile. Use localhost-only development unless the patched version has been installed.
7. Provide wallet-less read-only tracking, correct-chain gating for writes, account/chain change refresh, wait-for-receipt success, clear rejected/reverted/pending states, and a transaction/explorer link when available.
8. On submit, persist local text only after transaction confirmation. If storage fails, still show confirmed ID and on-chain status. Verify the saved text hash before displaying it. Missing or mismatched local text must not hide status.
9. Staff view checks hasRole(STAFF_ROLE, account), lists cases from submission events, reads current records, and offers only legal next actions. The contract remains the security boundary. Keep direct Track-by-ID available if log retrieval fails.
10. Add a prominent “classroom prototype — fictional data only — not an official grievance portal” notice. Avoid official college branding or imply institutional approval; if a BMS name is retained, mark the app as unofficial and direct real/sensitive issues to official channels.
11. Demonstrate the full flow locally first. For a public demo, verify source and exercise submit → student lookup → unauthorized update reverts → staff UnderReview → Resolved → Closed. Record a separate local manifest if Sepolia is unavailable; never represent local state as public-testnet evidence.
12. Keep a short offline backup: seeded fictional complaint, screenshots, and a brief recording of the verified flow. A recording supplements but does not replace a live demo.

### P0 test and demo gates

- A non-staff address, including admin without STAFF_ROLE, cannot update or close.
- Revoking staff removes write capability immediately.
- Only the exact forward transitions succeed; all other transitions revert.
- An invalid ID cannot return an apparent Pending record from a zero-initialized mapping.
- Current status is readable without wallet connection; wallet-required writes refuse the wrong network.
- Events match state transitions and show the actor; timeline order uses block number/log index, with timestamps described as approximate block time.
- If localStorage or RPC/log queries fail, the UI explains the failure and retains the confirmed ID/status lookup path.
- Never enter live student names, USNs, phone/email, real allegations, or evidence during rehearsal.

## Recommended 48-hour execution order

Use elapsed time from implementation start, not a calendar schedule.

| Time | Work | Gate / cut |
|---|---|---|
| T+0–1h | Initialize Git; bootstrap Hardhat 3 Ethers/Mocha; pin solc 0.8.39 and package versions; patch Vite; preflight Sepolia RPC, wallet, explorer, and faucet without deploying | **Minute 45:** if Hardhat cannot scaffold, compile, and pass one minimal test, move the contract lane to Remix and use its Solidity Unit Testing plugin/manual negative checks. Do not spend the timebox debugging setup. |
| T+1–7h | Implement registry and contract tests; generate ABI from compiled artifact | Freeze function/event ABI before frontend integration. |
| T+1–8h (parallel after ABI freeze) | Complete frontend entry, StaffView, styling, wallet states, status timeline, and staff queue | Keep file ownership disjoint from the contract lane. |
| T+7–14h | Integrate on local Hardhat chain with separate admin, staff, and student wallets; fix the full student-to-staff-to-track flow | No bonuses until P0 negative cases and read paths pass. |
| T+14–20h | Deploy once to Sepolia if preflight passed; verify source; update frontend address/deployment block; test the real deployed flow | Do not deploy a throwaway Remix contract then deploy again through Hardhat. If Hardhat is primary, Remix stays a prepared fallback using canonical source. |
| T+20–28h | Rehearse five-minute demo; prepare seeded fictional data/screenshots/recording; freeze features | Stop feature work at T+28h. Keep remaining time for regressions, RPC/faucet failures, and setup issues. |

### Agent work split for the later build

- **Contract lane:** contract, Hardhat config, deployment module, tests, ABI export. Owns Solidity and contract artifacts.
- **Frontend lane:** frontend entry, StaffView, CSS, wallet UX, read/submit/update flows. Integrates only after the ABI is frozen.
- **Integration/review lane:** run the acceptance checklist against local and public deployments, inspect role boundaries, check privacy copy, and update README/demo notes. Must not edit contract/frontend files while those lanes are active.

Start with Git because parallel agents share the workspace. Keep file ownership disjoint and have one integrator reconcile the ABI, deployment config, and lockfiles.

## Remix fallback

Remix is the emergency contract tool, not a second maintained source tree. If the 45-minute Hardhat bootstrap gate fails:

1. Use the same canonical Solidity source and exact OpenZeppelin release import.
2. Match solc 0.8.39, optimizer enabled with 200 runs, Cancun EVM target, constructor arguments, and metadata settings used by the intended deployment.
3. Run Remix Solidity Unit Testing or manually prove the full P0 transition/authorization matrix before deployment.
4. Use Injected Provider only after confirming the target chain ID in the wallet.
5. Verify source if the chosen explorer/plugin supports it; record any verification failure explicitly.
6. Save address, transaction hash, deployment block, compiler settings, constructor roles, and verification link in a separate Remix manifest.
7. Back up the Remix workspace/source outside browser storage. Do not assume browser storage alone is durable.

Do not treat successful compile/deployment as proof of authorization and transition behavior. Do not maintain a flattened fork unless pinned imports fail.

## Feature priority

| Priority | Feature | Why |
|---|---|---|
| P0 | Submit, staff update/close, public lookup, role checks, event records, synthetic-only banner | Directly satisfies the assigned case and proves the trust boundary |
| P1 | Public event timeline with actor, status change, block/time, and transaction link | Makes the core blockchain benefit inspectable in seconds |
| P1 | Staff queue filter by current status and direct case-ID search | Small frontend improvement after StaffView exists |
| P2 | Admin grant/revoke screen, categories, appeals/reopen, comments/reasons | Avoid under this timebox; these expand workflow/governance and need separate requirements |
| Out of scope | AI classification, tokens, voting, rewards, IPFS uploads, anonymity/ZK claims, staking/rate limits, production backend, real student identity | Adds risk, dependencies, or misleading claims without strengthening the core demo enough |

## Privacy, policy, and production boundary

- BMSIT&M’s CICC page describes confidentiality for committee proceedings and links separate institutional grievance channels. Its SC/ST grievance portal collects identity and complaint information. Never enter such real records into this public-chain demo.
- UGC’s 2023 student-grievance rules require an institutional SGRC process and an appeal route through an Ombudsperson; among other timeframes, the committee report/recommendation is preferably within 15 working days, an appeal may be made within 15 days, and the Ombudsperson should endeavour to resolve an appeal within 30 days. This status enum is not that process and must not be presented as a decision, hearing, or remedy.
- India’s DPDP Act/Rules have phased commencement. The MeitY notification places the main processing provisions in an 18-month commencement bucket from 13 November 2025 (13 May 2027). Do not claim the whole Act is already operative or wholly inactive; check the exact provision and current notifications before any real-data use.
- A hash is integrity evidence only when compared against exact content. It is not encryption, anonymity, institutional identity, or erasure. Wallet address, transaction, hash, status, and event relationships remain public and persistent.
- Any real pilot would need written institutional approval, authenticated identity/authorization, confidential shared storage, retention/correction/erasure and incident processes, SGRC/specialized-channel routing, and privacy/security review. A permissioned chain alone does not solve these issues.

## Primary source register

Evidence levels describe source type: **L1** = law/regulation/specification; **L2** = first-party platform/library or institutional documentation. They are primary sources for the stated claim, not independent evaluations of the whole architecture.

| Source | Supports | Limitation or caveat |
|---|---|---|
| [Hardhat 3 setup](https://hardhat.org/docs/getting-started), [Ethers/Mocha toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers), [testing](https://hardhat.org/docs/guides/testing), [coverage](https://hardhat.org/docs/tutorial/coverage), [Ignition](https://hardhat.org/docs/guides/deployment/using-ignition) — L2 | Node/toolchain requirements, Ethers/Mocha tests, coverage, repeatable deployment | Tool versions can change; pin what is installed and commit lockfiles |
| [Remix imports](https://remix-ide.readthedocs.io/en/latest/import.html), [safe use](https://remix-ide.readthedocs.io/en/latest/security.html), [deploy/run](https://remix-ide.readthedocs.io/en/latest/run.html), [verification](https://remix-ide.readthedocs.io/en/latest/contract_verification.html), [file explorer/workspaces](https://remix-ide.readthedocs.io/en/latest/file_explorer.html) — L2 | Browser fallback, pinned imports, matching compiler settings, verification and workspace backup | Manual workflow; Etherscan verification requires configuration/API credentials |
| [OpenZeppelin AccessControl](https://docs.openzeppelin.com/contracts/5.x/access-control) — L2 | Staff-role grant/revoke and DEFAULT_ADMIN_ROLE sensitivity | Standard role control does not prove institutional identity |
| [Solidity mappings](https://docs.soliditylang.org/en/latest/types.html#mappings) — L2 | Unassigned mapping keys return zero values; explicit existence validation is necessary | Exact storage design remains an implementation decision |
| [Ethereum storage/events](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/) — L2 | Events support off-chain history; contracts should keep current readable state | RPC providers may cap or fail old log queries |
| [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193), [Ethers v6 docs](https://docs.ethers.org/v6/getting-started/) — L1/L2 | Wallet account/network changes and Ethers read/event patterns | Injected wallet/provider behavior can vary; handle errors |
| [Ethereum Networks](https://ethereum.org/developers/docs/networks/), [Development Networks](https://ethereum.org/developers/docs/development-networks/), [Ethereum Foundation Hoodi update](https://blog.ethereum.org/en/2026/12/01/glamsterdam-hoodi-reschedule) — L2 | Current testnet roles and Sepolia guidance/lifecycle | Official pages differ on long-term recommendation; deployment-day preflight is required |
| [Solidity 0.8.39 release](https://www.soliditylang.org/blog/2026/11/19/solidity-0.8.39-release-announcement/), [compiler known bugs](https://docs.soliditylang.org/en/latest/bugs.html) — L2 | Current released compiler and bug-list review | Pin compiler for source verification and review code-path applicability |
| [Vite security advisory GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7), [Vite supported releases](https://vite.dev/releases) — L2 | Vite 5.4.8 is affected when dev server is network-exposed; supported patched branches | Advisory impact requires a network-exposed dev server; still upgrade before exposing or publishing |
| [BMSIT&M CICC](https://bmsit.ac.in/cicc.php), [SC/ST grievance portal](https://projects.bmsit.ac.in/grievance) — L2 | Local specialist/confidential channels exist and real forms collect personal data | These pages do not fully establish current institutional SGRC/university arrangements |
| [UGC 2023 Regulations](https://www.ugc.gov.in/e-book/UGC_Regulation/files/basic-html/page1004.html), [UGC procedure](https://www.ugc.gov.in/e-book/UGC_Regulation/files/basic-html/page999.html) — L1 | SGRC, hearing, reporting, and Ombudsperson process/timelines | This DApp does not implement the regulated process |
| [DPDP commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf), [DPDP Rules 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) — L1 | Staged commencement dates and rule text | Not legal advice; re-check exact current provisions before any real-data pilot |
| [IPFS privacy/encryption](https://docs.ipfs.tech/concepts/privacy-and-encryption/) — L2 | CIDs/provider metadata are public; content needs encryption for confidentiality | Encryption adds key-management and recovery requirements |
| [Supabase Auth](https://supabase.com/docs/guides/auth), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) — L2 | Possible future shared-store pattern with authentication and row policies | Not selected: no project is provisioned, and correct policy/sync work is outside this deadline |

## Decisions to revisit only if scope changes

1. If staff must review complaint text on another device, this localStorage architecture no longer meets the workflow; add a secured shared backend with authentication/RLS and chain/database recovery design before implementation.
2. If the case handout requires on-chain text, anonymity, an appeal step, real identity, or formal institutional integration, stop and revise the design instead of quietly stretching this demo.
3. Recheck Sepolia, faucets, explorer verification, package advisories, and compiler versions on the actual implementation/deployment day.
4. Reassess the name “BMS Samadhan”; avoid official-looking college branding unless authorized, and retain a visible unofficial-prototype notice.

