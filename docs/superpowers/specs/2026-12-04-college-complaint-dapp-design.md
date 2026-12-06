# College Complaint Management DApp — Design

## Intent

Plan a small seminar prototype around the stated case: students submit complaints, authorized staff update their status, and anyone can read the on-chain status. The four required contract surfaces are `submitComplaint`, `updateStatus`, `getComplaint`, and `closeComplaint`.

The prototype demonstrates role checks and an auditable status lifecycle. It is not an official student grievance portal and must use synthetic records only.

## Goals

- A student wallet can submit a complaint record and receive a stable complaint ID.
- Only an address with `STAFF_ROLE` can advance or close a complaint.
- The public contract exposes current status and emits an event for every complaint lifecycle change.
- A visitor can look up a complaint by ID without signing a transaction.
- A Hardhat deployment is the primary path; Remix remains a rehearsed emergency compile/deploy path for the same contract.
- The demo runs with a small, explicit dependency set and fits the seminar timebox.

## Non-goals and anti-goals

- No production use, real student details, attachments, institutional credentials, or real grievance intake.
- No tokens, voting, AI classification, anonymous-submission claim, ZK, private transaction routing, SLA automation, appeals, reopen flow, categories, analytics, or multi-department governance.
- No public IPFS uploads. A content hash proves a match against demo text; it does not make the sender or content anonymous.
- No claim that public blockchain events prove a person's institutional identity or replace an SGRC decision.

## Proposed architecture

Use a Solidity registry on Sepolia for the complaint ID, reporter address, content hash, status, and timestamps. The browser computes a Keccak-256 digest of the exact UTF-8 bytes entered as **synthetic** complaint text (no JSON normalization or attachments). It stores that text in browser `localStorage` under a key namespaced by chain ID, contract address, and complaint ID so a student and staff member can switch wallets in the same demo browser. This storage is a demo convenience only: it does not sync across devices, is not access-controlled, and is not suitable for real complaints. The contract cannot verify that a submitted digest corresponds to synthetic text, so the app must show a clear fictional-data-only notice before submission; any direct contract submissions cannot be classified as demo-generated. If multi-device viewing or real data becomes a requirement, stop and design a private backend and privacy review before implementation. If a local-storage write fails after the transaction confirms, show the transaction and complaint ID and continue to display on-chain status.

The contract begins in `Pending`. `updateStatus` allows staff to move `Pending → UnderReview → Resolved`; `closeComplaint` allows staff to move `Resolved → Closed`. For this demo, `Closed` means staff marked a resolved case administratively complete; it does not mean the student acknowledged the outcome or that a statutory appeal has ended. `getComplaint(id)` returns the current public record. `ComplaintSubmitted` and `StatusUpdated` events provide the timeline. The UI queries event logs; the contract does not keep a second unbounded history array or expose a `getHistory()` function. The staff view derives IDs from all `ComplaintSubmitted` logs and reads current records by ID; this publicly links reporter addresses to cases. Participants must submit only fictional demo records; the contract cannot enforce that rule, and external submissions may appear in the list.

Anyone may submit and read; only staff addresses are authorized to update. `DEFAULT_ADMIN_ROLE` can grant and revoke `STAFF_ROLE`. The constructor takes separate initial administrator and staff addresses so the demo is ready without a role-grant transaction. Wallet addresses and submitted hashes are public and linkable, so all values must be fictional.

Use Hardhat 3 with its Ethers/Mocha toolbox for contract work and Ethers v6 `BrowserProvider` for the Vite frontend. Compile Solidity 0.8.28 with optimizer 200 and explicit `cancun` EVM target. Do not add RainbowKit or Scaffold-ETH hooks to this Ethers-only frontend; RainbowKit's documented setup brings in wagmi and viem, which would add a second client model ([RainbowKit setup](https://rainbowkit.com/docs/installation), [Hardhat Ethers toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers)). Pin the exact packages and lockfile at implementation time. Hardhat 3's documented minimum Node version is 22.13.0 ([Hardhat setup](https://hardhat.org/docs/getting-started)).

## State and permission rules

| Current state | Action | Caller | Next state |
|---|---|---|---|
| — | `submitComplaint` | Any wallet | `Pending` |
| `Pending` | `updateStatus(UnderReview)` | `STAFF_ROLE` | `UnderReview` |
| `UnderReview` | `updateStatus(Resolved)` | `STAFF_ROLE` | `Resolved` |
| `Resolved` | `closeComplaint` | `STAFF_ROLE` | `Closed` |
| Any other transition | — | Any caller | Revert |

No `Rejected`, `Reopened`, arbitrary status setter, or admin timeout is part of this design. A public on-chain event timeline is not an appeal mechanism.

## Approaches considered

| Approach | Tradeoff | Decision |
|---|---|---|
| Put the full complaint text on-chain | Few moving parts, but permanently public and unsuitable even for ordinary grievance details | Reject |
| Store a digest on-chain and synthetic text in same-browser local storage | Small, demoable, and demonstrates integrity/status without a backend; one-browser limitation is explicit | **Choose for the seminar prototype** |
| Build a private API/database or permissioned chain | Needed to explore real multi-device intake, identity, retention, and access control; exceeds the seminar demo scope | Future work only |

## Remix fallback

`contracts/ComplaintRegistry.sol` remains the only hand-maintained contract source. Keep a generated flattened copy only if package imports cannot be loaded reliably in Remix. Match Solidity `0.8.28`, optimizer enabled with 200 runs, EVM target, constructor arguments, and dependency versions. Rehearse the alternate route in Remix using Injected Provider on Sepolia, deploy the same contract, verify it, and record its own address separately. Remix supports imported source files and contract verification; flattening is a fallback source-loading strategy, not a second implementation ([Remix imports](https://remix-ide.readthedocs.io/en/latest/import.html), [Remix deployment](https://remix-ide.readthedocs.io/en/latest/run.html), [Remix verification](https://remix-ide.readthedocs.io/en/latest/contract_verification.html)).

## Open implementation calls

- Use exact current compatible Hardhat 3, toolbox, OpenZeppelin 5.x, and Ethers 6 package versions, then commit the lockfile.
- Generate the Remix fallback from the canonical contract and verify compiler, optimizer, EVM target, constructor address, and imports during rehearsal.

## Timebox assumption

The existing plan is dated 4 December while its research note lists the SDP as 3–5 December, so the former “deploy the night before” assumption is stale. Treat this as a priority-ordered plan, not three fresh full days. If the 5 December deadline still applies, contract tests and the Remix compile/deploy rehearsal come before UI polish or slides.

## Research basis and limits

The original case handout and rubric are not in the workspace, so the design implements only the user-provided base requirement until that source is checked. The [UGC 2023 student grievance regulations](https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf) require institutional committee and appeal processes; this demo does not implement them. Official [IPFS privacy guidance](https://docs.ipfs.tech/concepts/privacy-and-encryption/) says content is public unless encrypted. Ethereum events are for off-chain consumers and cannot be read back by a Solidity view function ([Ethereum data storage](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/)). The data-flow decision above is therefore limited to synthetic, same-browser demonstration records.
