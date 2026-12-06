# Contract Architecture — College Complaint Management (Case Study 9)

> Research-only note. No product code changed. Repo root: `casestudy_cca`.
> Stack: Solidity 0.8.28, OpenZeppelin Contracts 5.x, Hardhat 3 + Ignition.
> Audience: security & blockchain architect (Samsung R&D) evaluating a <2-day seminar demo.

## TL;DR recommendation

**Keep (a): single `ComplaintRegistry` + `Status` enum + current-status storage + `ComplaintSubmitted` / `StatusUpdated` events. Reject (b) on-chain history array, (c) factory-per-complaint, and (d) upgradeable proxy for this demo.**

Reasons: (a) is the smallest auditable surface, cheapest gas, simplest frontend (`getComplaint` + `queryFilter`), and directly matches the required functions `submitComplaint / updateStatus / getComplaint / closeComplaint`. The other three add deployment complexity, gas, or upgrade-trust risk with zero demo payoff. Details in §1.

**Access control: keep OpenZeppelin `AccessControl` with `STAFF_ROLE` + `DEFAULT_ADMIN_ROLE`, constructor `(initialAdmin, initialStaff)`.** `Ownable2Step` is wrong (single owner ≠ "authorized staff"); custom mapping is wrong (reinvents audited code, loses `RoleGranted/Revoked` events, fails evaluator expectations). Details in §2.

**Top 5 risks (read first):**

1. **False privacy:** `bytes32` keccak of short complaint text is *not* confidential — dictionary/brute-force re-identifies it. Reporter address is public and linkable. Claim integrity only, never confidentiality; fictional data only.
2. **Single-admin centralization:** `DEFAULT_ADMIN_ROLE` on one EOA can grant/revoke all staff unilaterally. Acceptable for demo only; production needs multisig/timelock.
3. **Spam/griefing:** permissionless `submitComplaint` with no fee or rate limit lets anyone bloat state and drown real complaints. Out of scope for demo but must be disclosed.
4. **No upgrade path by design:** non-upgradeable registry means a logic bug requires redeploy + data migration. Correct tradeoff for <2 days, but state this explicitly.
5. **Event-trail fragility:** timeline lives in logs, not storage. Logs are not readable on-chain, depend on RPC/archive retention, and need deployment-block-bounded `queryFilter`. Do not claim "immutable on-chain history queryable by contract."

---

## 1. Architecture comparison (Q1)

### 1.1 Option (a) — Single registry + enum + event log (CURRENT, RECOMMENDED)

```solidity
enum Status { Pending, UnderReview, Resolved, Closed }
struct Complaint { uint256 id; address reporter; bytes32 contentHash; Status status; uint64 createdAt; uint64 updatedAt; }
mapping(uint256 => Complaint) private _complaints;
uint256 private _nextId;
```

| Dimension | Assessment |
|---|---|
| Complexity | Minimal: 1 contract, 4 functions, 1 mapping + counter. Easiest to audit, test, deploy via Ignition, and demo-fallback via Remix. |
| Gas | Cheapest steady-state: 1 SSTORE per submit (~new slot), 1 SSTORE per transition. No per-complaint deployment. |
| Auditability | Best: linear state machine, explicit `onlyRole(STAFF_ROLE)`, custom errors, two events. Reviewer can trace every transition in ~100 lines. |
| Upgrade risk | None (immutable). Bug = redeploy. For a 2-day teaching demo this is a feature: no proxy admin keys, no storage-collision class. |
| Demo risk | Lowest: one address in frontend `.env`, one ABI, `queryFilter` from deployment block reconstructs timeline. |

### 1.2 Option (b) — Event-sourced / append-only status history on-chain

Store `StatusChange[]` or `mapping(id => History[])` in storage *in addition to* events.

| Dimension | Assessment |
|---|---|
| Complexity | Medium: extra struct, push logic, pagination getters needed (unbounded array getters are a known foot-gun). |
| Gas | Strictly worse: every transition pays extra SSTORE per history entry (~20k gas per new slot) vs ~375 gas per LOG topic. No new trust property — events already commit to ordering via block number/tx index. |
| Auditability | Worse: must reason about array growth, getters, and whether history can diverge from current `status`. |
| Upgrade risk | Same immutability as (a), no benefit. |
| Demo risk | Higher: frontend must paginate; temptation to add `getHistory(id)` returning full array risks OOG on long histories. |

**Verdict: reject.** Events already give an off-chain audit trail. On-chain history duplicates it at higher gas with new DoS surface (see SWC-128 discussion in §7). Only justified if a *contract* must verify past states — it does not here.

### 1.3 Option (c) — One contract per complaint (factory)

`ComplaintFactory` deploys a minimal `Complaint` clone per submit (e.g. ERC-1167 minimal proxy).

| Dimension | Assessment |
|---|---|
| Complexity | High: factory, clone init, per-instance access control, address registry, frontend must track N addresses. |
| Gas | Worse: ~40–60k gas per clone deploy vs ~60–100k for a registry entry? Actually registry entry is far cheaper (single SSTORE). Clones only win if per-complaint logic diverges — it does not. |
| Auditability | Worse: reviewer must check init-front-running (uninitialized clone takeover), factory access control, and cross-contract `msg.sender` semantics. Classic proxy pitfalls apply (see EIP-1167 / OZ Clones docs). |
| Upgrade risk | Worse: N instances to migrate; beacon-upgrade reintroduces centralization. |
| Demo risk | Highest: address discovery, ABI per instance, Sepolia faucet drain on spam. |

**Verdict: reject.** Factory pattern fits heterogeneous or sovereign instances (e.g. per-user vaults). Here complaints are homogeneous rows — a mapping is the correct data structure.

### 1.4 Option (d) — Upgradeable proxy (UUPS / Transparent)

| Dimension | Assessment |
|---|---|
| Complexity | High: initializer vs constructor, storage-gap discipline, `_authorizeUpgrade`, plugins, `UPGRADE_INTERFACE_VERSION`. OZ docs warn: "using upgradeable proxies correctly and securely is a difficult task that requires deep knowledge of the proxy pattern, Solidity, and the EVM" (https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable). |
| Gas | Transparent proxy adds admin-check overhead per call; UUPS adds implementation-side upgrade logic. Negligible at demo scale but nonzero. |
| Auditability | Worst for <2 days: reviewer must check storage-layout compatibility (EIP-1967 slots `0x3608…bbc`, `0xb531…6103`), function-selector clashes (Transparent vs UUPS), and upgrade-admin capture. EIP-1822 warns `updateCodeAddress`/`proxiableUUID` must be present and restricted or proxy becomes "entirely unusable" (https://eips.ethereum.org/EIPS/eip-1822#restricting-dangerous-functions). |
| Upgrade risk | **Inverts the threat model:** fixes future bugs but creates a present privileged attacker (whoever holds upgrade rights can replace all logic). For a seminar judged on security, shipping a proxy *without* timelock/multisig looks worse than shipping immutable code with a disclosed redeploy plan. |
| Demo risk | High: Hardhat Ignition + Upgrades plugin + Remix fallback triple path; initializer misuse (`constructor` instead of `initialize`) bricks Sepolia deploy on demo day. |

Background: OZ now recommends UUPS over Transparent as "lighter and more versatile" but both share the same upgrade-trust problem (Context7 query on `/openzeppelin/openzeppelin-contracts-upgradeable`; https://eips.ethereum.org/EIPS/eip-1967; https://eips.ethereum.org/EIPS/eip-1822).

**Verdict: reject for v2 demo.** Revisit only if the seminar extends to a multi-semester pilot with timelocked governance.

### Recommendation

**Ship (a).** Document the explicit non-goals: no on-chain history array, no factory, no proxy. The evaluator will reward a small contract with a stated redeploy-and-migrate recovery plan over a half-understood proxy.

---

## 2. Access control (Q2)

### Recommended role model

```solidity
bytes32 public constant STAFF_ROLE = keccak256("STAFF_ROLE");
// DEFAULT_ADMIN_ROLE from AccessControl.
constructor(address initialAdmin, address initialStaff) {
    require(initialAdmin != address(0) && initialStaff != address(0));
    _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    _grantRole(STAFF_ROLE, initialStaff);
}
```

* `submitComplaint`: any wallet (including staff/admin acting as wallets).
* `updateStatus` / `closeComplaint`: `onlyRole(STAFF_ROLE)` only.
* `grantRole` / `revokeRole(STAFF_ROLE)`: `DEFAULT_ADMIN_ROLE` only (OZ default: every role's admin is `DEFAULT_ADMIN_ROLE` unless `_setRoleAdmin` changes it).
* Admin need *not* hold `STAFF_ROLE` to administrate, and staff need *not* hold admin. Grant both to the same address in local dev for convenience, but test the separated case.

This matches OZ 5.x semantics: "accounts with a role cannot grant or revoke it … you will need help from the role's admin … `DEFAULT_ADMIN_ROLE` acts as the default admin role for all roles" and `_grantRole` is the internal constructor-time grant path (https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/master/docs/modules/ROOT/pages/access-control.adoc; verified via Context7 `query-docs` on `/openzeppelin/openzeppelin-contracts`).

### Why not `Ownable2Step` / `Ownable`?

* Single-owner model cannot express "multiple authorized staff + admin grants/revokes" without adding a mapping anyway — at which point you have rebuilt a worse `AccessControl`.
* `Ownable2Step` (pending-owner + `acceptOwnership`, https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/master/contracts/access/Ownable2Step.sol) fixes fat-finger transfers, not multi-user authorization. ethereum.org explicitly frames RBAC as the fix for single-owner centralization: "Registering a single address as Owner … represents a single point-of-failure … using a role-based access control pattern with multiple administrative accounts may be a better option" (https://ethereum.org/en/developers/docs/smart-contracts/security/#role-based-access-control).
* The case-study wording "authorized staff" signals a *set*, not a person. An evaluator will mark `onlyOwner` as a requirements miss.

### Why not custom `mapping(address => bool) isStaff`?

* Loses OZ's `RoleGranted` / `RoleRevoked` events (off-chain audit of *who* was staff when), `renounceRole`, `getRoleAdmin`, and `AccessControlEnumerable` extension path.
* Reintroduces review burden: zero-address checks, duplicate-grant handling, event emission — all already audited in OZ 5.x.
* Signals "not-invented-here" to a Samsung reviewer. Use the standard library.

### Constructor details that matter

* Use internal `_grantRole` in the constructor, not external `grantRole` (caller would need admin rights it does not yet have in all flows; `_grantRole` is the documented construction path).
* Validate both addresses nonzero; allow `initialAdmin == initialStaff` for single-operator demos but emit both grants so the trail is explicit.
* Do **not** auto-grant `STAFF_ROLE` to `msg.sender`/deployer — explicit parameters prevent "deployer silently retains staff rights on Sepolia" findings.
* For production, note the hardening path without implementing it now: `AccessControlDefaultAdminRules` (single admin, 2-step transfer + delay) or transfer admin to a `TimelockController`/Safe multisig. Cite the OZ access-control page: "this role carries significant risk … we provide `AccessControlDefaultAdminRules`" (same source as above).
* Reference requested: https://docs.openzeppelin.com/contracts/5.x/access-control

---

## 3. State machine (Q3)

Required transitions: `Pending → UnderReview → Resolved → Closed`. No skips, no backwards moves, no updates on `Closed`.

### Recommended encoding: explicit sequential checks + custom errors

```solidity
// updateStatus: only Pending->UnderReview or UnderReview->Resolved.
if (c.status == Status.Pending && newStatus == Status.UnderReview) { /* ok */ }
else if (c.status == Status.UnderReview && newStatus == Status.Resolved) { /* ok */ }
else revert InvalidTransition(uint8(c.status), uint8(newStatus));
```

* Most auditable for 4 linear states: reviewer sees every legal edge in ~6 lines. A transition-table (`mapping(Status => Status)` or bitmask) saves nothing here and hides edges behind initialization.
* A modifier (`onlyValidTransition(id, newStatus)`) is acceptable but inferior: it splits the transition rule from the function body and complicates NatSpec. Prefer inline checks + a shared internal `_transition` helper if both `updateStatus` and `closeComplaint` share timestamp/event logic.
* Use `revert` + custom errors (`UnknownComplaint(id)`, `EmptyContentHash()`, `InvalidTransition(from,to)`, plus OZ's `AccessControlUnauthorizedAccount`), not `require` strings — cheaper and testable with `revertedWithCustomError`. Solidity docs: custom errors "will usually be much cheaper than a string description" (https://docs.soliditylang.org/en/v0.8.28/control-structures.html#revert).

### Should `updateStatus` accept `Closed`?

**No. Keep `closeComplaint(uint256)` separate (as proposed). Justify:**

1. **Intent separation:** closing is an administrative terminal mark ("no further action in this demo"), distinct from investigative progress. Separate function = separate event semantics and separate frontend button/permission review.
2. **Least privilege / least surprise:** a staff key compromised for "resolve" should not also close arbitrary cases unless explicitly granted — here both need `STAFF_ROLE`, but the split still forces the caller to name the terminal action.
3. **Audit clarity:** `updateStatus` accepting `Closed` would need a third legal edge (`Resolved → Closed`) inside the same function, weakening the "two edges only" invariant a reviewer checks. The current split gives each function one invariant: `updateStatus` = exactly 2 edges; `closeComplaint` = exactly 1 edge.
4. **Accident prevention:** frontend or script passing `Status.Closed` (uint 3) by enum-index mistake must revert in `updateStatus`, not silently terminalize a case.

If the evaluator asks "why not one function?" — answer: one function with an allow-list table is equally secure but less readable and easier to mis-call; the two-function split is the conservative, demo-legible choice.

---

## 4. Data model & privacy (Q4)

### Validation: `bytes32 contentHash` on-chain + plaintext in `localStorage` — correct *for a fictional-data demo*, dishonest if framed as privacy.

What the hash gives you:

* **Integrity commitment:** anyone with the plaintext can recompute `keccak256(text)` and prove "this is the text that was submitted for id N." No plaintext bytes pay calldata/storage cost.
* **Minimization:** chain stores 32 bytes + metadata, not variable-length grievance prose.

What it does **not** give you:

* **No confidentiality.** Solidity docs warn: "Making something `private` or `internal` only prevents other contracts from reading … but it will still be visible to the whole world" (https://docs.soliditylang.org/en/v0.8.28/contracts.html#state-variable-visibility). SWC-136 is explicit: "Any private data should either be stored off-chain, or carefully encrypted … attackers can look at contract transactions to determine values" (https://swcregistry.io/docs/SWC-136/). A `bytes32` hash of *publicly computable* text is worse than `private` storage — it is a deterministic fingerprint anyone can test guesses against.
* **Dictionary / brute-force re-identification:** `keccak256` is preimage-resistant (~2²⁵⁶) *only for high-entropy inputs*. Complaint texts ("hostel water not working", "refund fees") sit in a tiny guessable space. Attacker enumerates plausible strings, hashes each, compares to on-chain `contentHash`. Rainbow tables are unnecessary; a laptop suffices. Reporter address + timestamp narrows guesses further.
* **Equality leakage:** identical complaints produce identical hashes even without cracking — frequency analysis leaks which issue repeats.
* **Linkage:** `reporter` is public per struct/event. Mapping reporter → complaint IDs is trivial via `ComplaintSubmitted(reporter indexed)`. Combined with off-chain knowledge (class roster, timing), this deanonymizes students. The repo README already discloses this; keep that disclosure prominent.

### Is a salted hash better?

* `hash = keccak256(abi.encodePacked(salt, text))` with a **per-complaint random 256-bit salt** defeats rainbow tables and cross-complaint equality checks, and forces per-complaint brute force. This is strictly better and cheap (store `salt` alongside hash, or derive from `id + reporter + secret`).
* **But:** if the salt is stored on-chain (it must be, for third-party verification), a targeted brute-force of *that* complaint still works — salt does not add entropy to the *text*. Salt raises the cost from "one table for all complaints" to "one search per complaint," which does not protect low-entropy grievances.
* True confidentiality needs either (a) keep text + salt off-chain and treat the chain as a timestamped commitment (verifiable only by parties holding the secret), or (b) encryption with access-managed keys — both out of scope for a 2-day demo.
* Do **not** use `abi.encodePacked` with multiple variable-length args without care (SWC-133 hash-collision caveat); with `(bytes32 salt, string text)` via `abi.encode` the encoding is unambiguous. For the demo's single `keccak256(bytes(text))` computed off-chain in JS, collision risk is nil — the risk is brute force, not collision.

### Honest privacy claim (copy-paste for README/demo script)

> Only a `bytes32` content hash and status live on-chain; plaintext stays in this browser's `localStorage` and never leaves the demo machine. The hash is an *integrity anchor*, not encryption: anyone guessing the text can verify the hash, and reporter addresses plus status changes are public. This build provides **no anonymity and no confidentiality**. Use fictional records only; never real names, roll numbers, or real grievances.

---

## 5. Events vs storage for the audit trail (Q5)

**Confirm: events are the right audit mechanism here. Do not add an on-chain history array.**

* Events (`ComplaintSubmitted`, `StatusUpdated`) cost ~375 gas per topic + 8 gas/byte vs ~20k gas per new storage slot. For a write-rarely/read-often trail, logs are the cost-correct layer.
* The "current truth" (`status`, `updatedAt`) stays in storage for on-chain reads (`getComplaint`); the "how did we get here" lives in logs for off-chain reconstruction. This split is idiomatic.
* Recommended event shape (indexed fields enable filtering):

```solidity
event ComplaintSubmitted(uint256 indexed id, address indexed reporter, bytes32 contentHash, uint64 createdAt);
event StatusUpdated(uint256 indexed id, Status indexed oldStatus, Status indexed newStatus, address updatedBy, uint64 updatedAt);
```

Indexing `oldStatus/newStatus` is optional but lets the frontend filter "all resolutions" without decoding data fields. Keep `updatedBy` non-indexed or indexed based on query needs (index costs extra; `id` + `reporter`/`updatedBy` are the high-value filters).

### Limitations to disclose

* **Not readable on-chain:** contracts cannot `SLOAD` logs. Any future contract logic needing history (appeals, SLA escrow) would require on-chain storage — not needed today.
* **Pruning/indexing dependence:** logs live in transaction receipts, served by RPC nodes. Light clients, rate-limited public RPCs, and pruned nodes may not serve old logs. Frontend must (a) bound `queryFilter` from the deployment block (store it in `frontend/.env` per README), (b) handle `eth_getLogs` block-range limits by chunking, and (c) show "history unavailable" rather than "no history" on RPC failure.
* **No consensus on interpretation:** block number + log index order the trail; two transitions in the same block are ordered by tx index, not wall clock. Display `updatedAt` (block timestamp) as approximate.
* **Spoofing:** anyone can emit look-alike events from *other* contracts. Frontend must filter by the deployed registry address, not by event signature alone.

### Frontend query pattern

`contract.queryFilter(contract.filters.StatusUpdated(id), deployBlock, "latest")` + live `contract.on("StatusUpdated", …)` for updates; same for `ComplaintSubmitted`. Cache in `localStorage` keyed by `(chainId, registryAddress, id)`.

**No on-chain `StatusHistory[]` for this demo** — §1.2 reasoning stands. If the evaluator pushes, answer: "adds unbounded-storage DoS surface for a read path events already serve."

---

## 6. Security checklist (Q6)

| # | Threat | Applicability | Mitigation in recommended spec | Out of scope? |
|---|---|---|---|---|
| 1 | Unauthorized status change | **In scope — core.** | `onlyRole(STAFF_ROLE)` on `updateStatus`/`closeComplaint`; `DEFAULT_ADMIN_ROLE` alone cannot transition unless also granted `STAFF_ROLE`; tests for non-staff revert with `AccessControlUnauthorizedAccount`. | — |
| 2 | Access-control misconfiguration (zero admin, admin = 0, deployer retains rights) | **In scope.** | Constructor requires `initialAdmin != 0`, `initialStaff != 0`; uses `_grantRole`; no implicit `msg.sender` grant; tests cover zero-address revert and admin/staff separation. | Production hardening (multisig admin, `DefaultAdminRules`, timelock) disclosed, not built. |
| 3 | ID enumeration / privacy (reporter linkage, hash brute force) | **In scope as disclosure.** | Sequential IDs are intentional (pagination, demo legibility); mitigate by fictional data + README/event disclosure + salted-hash note (§4). Do not claim unpredictability. | Full anonymity (stealth addresses, ZK) explicitly out of scope. |
| 4 | Spam / griefing via free `submitComplaint` | **Real, accepted.** | Reject `bytes32(0)`; document no rate limit; Sepolia demo uses faucet-limited accounts. | Fee, CAPTCHA, allow-list, staking — out of scope; state it. |
| 5 | Front-running a status change | **Negligible here.** | Transitions are admin-authorized and order-independent (no value transfer, no beneficiary race). Two staff racing to update the same id just yields one revert (`InvalidTransition`) — no theft. | No commit-reveal needed. |
| 6 | Replay | **N/A (no signatures).** | No `ecrecover`/permits; every state change is a fresh `msg.sender`-authenticated tx. Standard nonce handling by the chain. Note SWC-121/122 do not apply. | — |
| 7 | Integer issues (`_nextId` overflow, timestamp cast) | **Negligible with 0.8.x.** | Solidity ≥0.8 reverts on overflow (https://docs.soliditylang.org/en/v0.8.28/control-structures.html#checked-or-unchecked-arithmetic); `_nextId` hitting 2²⁵⁶ is infeasible; `uint64(block.timestamp)` safe until year ~584 billion. Tests: `totalComplaints` increments monotonically. | `unchecked` increment for gas is unnecessary micro-opt; skip. |
| 8 | Reentrancy | **N/A.** | No ETH flows, no external calls, checks-effects-interactions by construction (state updated before event). No `call`/`transfer`/`delegatecall`. Cite: reentrancy needs external control-flow handoff (https://ethereum.org/en/developers/docs/smart-contracts/security/#reentrancy; https://docs.soliditylang.org/en/v0.8.28/security-considerations.html#reentrancy). | No `ReentrancyGuard` needed — adding it would be cargo-cult. |
| 9 | Event spoofing / fake registry | **In scope for frontend.** | Frontend pins registry address + chain ID; filters by contract address; ABI from `export-abi`. | — |
| 10 | Denial via unbounded loops / gas griefing | **In scope as absence.** | No loops, no array iteration, no batch functions. `getComplaint` is a single `SLOAD` pack. `submitComplaint` is O(1). (SWC-128 class avoided by construction: https://swcregistry.io/.) | If pagination (`getComplaints(from,to)`) is ever added, bound lengths and prefer off-chain indexing. |
| 11 | `tx.origin` auth, delegatecall, selfdestruct, oracle, randomness | **N/A.** | Use `msg.sender` (via OZ `Context`); no proxy/delegatecall; no `selfdestruct`; no oracle/price; no randomness. Each absence is a testable claim (`grep` for `tx.origin`, `delegatecall`, `payable`). | — |
| 12 | Timestamp dependence | **Minimal.** | `createdAt/updatedAt` are informational (block.timestamp, 15s granularity, miner-skewable per SWC-116). Never used for access decisions or funds. Disclose approximation. | — |

ConsenSys/Trail of Bits framing aligns: least privilege, checks-effects-interactions, no unnecessary value handling, and explicit fail-safe disclosure (https://consensysdiligence.github.io/smart-contract-best-practices/; https://ethereum.org/en/developers/docs/smart-contracts/security/).

---

## 7. Gas & DoS (Q7)

* **No unbounded loops or growing iteration.** Proposed design has zero loops. Storage grows O(N) in *entries*, never in *per-call cost* — each call touches a constant number of slots. This is the correct DoS posture (Solidity docs: "loops that do not have a fixed number of iterations … can cause the complete contract to be stalled": https://docs.soliditylang.org/en/v0.8.28/security-considerations.html#gas-limit-and-loops).
* **`_nextId` increment is safe.** `uint256 _nextId; _complaints[_nextId++]` with 0.8.x checked arithmetic reverts on overflow rather than wrapping (SWC-101 closed by compiler). Overflow requires 2²⁵⁶ submits — infeasible. Do not wrap in `unchecked` for a seminar; the ~30 gas saving is not worth the extra audit question.
* **`getComplaint` returning a struct is fine.** `returns (Complaint memory)` / tuple via ABI is a `view` function: free via `eth_call`, single-slot-pack read on-chain. Keep the struct small (id + reporter + hash + status + 2×uint64). Note: `uint64` timestamps + `Status` (uint8) pack with neighbours — saves slots vs `uint256` timestamps; keep as proposed.
* **No ETH surface:** no `payable`, no `receive`/`fallback`, no balance. State this so the reviewer does not hunt for withdrawal bugs.
* **Event indexing cost:** each `indexed` topic costs extra LOG gas; 3-indexed `StatusUpdated` is still orders cheaper than a storage history entry. Fine.

---

## 8. Testing — what a security reviewer expects (Q8)

Beyond happy-path submit → under-review → resolved → closed:

1. **Access:** non-staff `updateStatus`/`closeComplaint` revert (`AccessControlUnauthorizedAccount` with account + role); staff can act; admin alone (without `STAFF_ROLE`) cannot transition; `grantRole`/`revokeRole` by admin works, by non-admin reverts.
2. **Transitions (all 16 pairs):** legal 3 pass; other 13 revert `InvalidTransition` — incl. skips (`Pending→Resolved`), backwards (`Resolved→UnderReview`), self (`Pending→Pending`), any-from-`Closed`, and `updateStatus(id, Closed)` always reverts (must use `closeComplaint`).
3. **Unknown ID:** `getComplaint(999)`, `updateStatus(999,…)`, `closeComplaint(999)` all revert `UnknownComplaint` (not silent default struct).
4. **Zero hash:** `submitComplaint(bytes32(0))` reverts `EmptyContentHash`.
5. **Monotonic IDs + isolation:** two submits get sequential ids; transitioning id A never affects id B; `totalComplaints`/`_nextId` view matches.
6. **Events:** `ComplaintSubmitted` and `StatusUpdated` assert exact args (id, reporter/updater, old/new status, timestamps); frontend-relevant filters (`id`, `reporter`) behave.
7. **Constructor:** zero `initialAdmin`/`initialStaff` reverts; deployer gets no implicit role; `hasRole` checks for both seeds.
8. **Staff lifecycle:** grant → act → revoke → act reverts; `renounceRole` by staff removes rights.
9. **Timestamps:** `createdAt <= updatedAt`; `updatedAt` advances on transition (mine with time increase in Hardhat).
10. **Negative plumbing:** direct `grantRole` from non-admin reverts; `STAFF_ROLE` constant equals `keccak256("STAFF_ROLE")`; no `payable` paths accept ETH (call with value reverts).

Fuzz bonus (if time): random sequences of `updateStatus` calls never reach an illegal state; `nextId` never reuses an id.

---

## 9. Blunt assessment — what a knowledgeable evaluator will flag (Q9)

1. **`localStorage` plaintext + public reporter = deanonymization demo.** Anyone with brief laptop access reads all grievance text; anyone with chain access links reporters to ids. Calling the hash "privacy" is the single fastest way to lose credibility. Call it an integrity anchor for fictional data.
2. **Single EOA admin is centralization theater.** One compromised key rewrites the whole staff set. Fine for 48 hours, but the README must say "replace with Safe multisig + timelock before any pilot" — and mean it.
3. **`Closed` semantics are hand-waved.** Does Closed mean student-accepted, SLA-met, or admin-bored? Without a student-ack or appeal (`reopen`), the lifecycle teaches "staff can terminally bury complaints." An evaluator will ask where the grievance-redress appeal (cf. UGC 2023 SGRC language) lives. Answer: nowhere — this is a status-tracker, not a redress system. Say so.
4. **No spam defense + no pause.** Free permissionless submits + no `Pausable`/circuit breaker = trivial log-flood on demo day. You chose simplicity; own the tradeoff in writing instead of letting the reviewer discover it live.
5. **Timestamps are not SLAs.** `updatedAt` proves ordering, not responsiveness. Do not present "transparent tracking" as accountability without response-time rules, escalation, or reporter recourse.
6. **Naive-hash equality leak.** Duplicate grievances share a hash — visible clustering of dissent. Salt per complaint (§4) costs one line; skipping it without a stated reason reads as careless.
7. **Missing `totalComplaints`/`nextId` view** forces the frontend to guess ids or scan from zero. A reviewer expects either an explicit counter getter or a documented `queryFilter`-only discovery path with deployment-block pinning.
8. **Proxy envy.** Adding UUPS/"upgradeable" to impress will backfire: the reviewer will probe storage collisions, initializer bugs, and upgrade-key custody — all harder than the registry itself. Immutable + disclosed redeploy plan scores higher.

None of these kills the seminar if disclosed up front with fictional data. All of them kill it if discovered by the evaluator first.

---

## 10. Recommended final contract spec

Solidity `^0.8.28`, OZ 5.x `AccessControl`, no proxy, no ETH, custom errors.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

enum Status { Pending, UnderReview, Resolved, Closed }

struct Complaint {
    uint256 id;
    address reporter;
    bytes32 contentHash;
    Status status;
    uint64 createdAt;
    uint64 updatedAt;
}

bytes32 constant STAFF_ROLE = keccak256("STAFF_ROLE"); // DEFAULT_ADMIN_ROLE from OZ.

constructor(address initialAdmin, address initialStaff); // both != 0; _grantRole both.

function submitComplaint(bytes32 contentHash) external returns (uint256 id);
function updateStatus(uint256 id, Status newStatus) external onlyRole(STAFF_ROLE);
  // legal: Pending->UnderReview, UnderReview->Resolved. All else incl. Closed target reverts.
function closeComplaint(uint256 id) external onlyRole(STAFF_ROLE);
  // legal: Resolved->Closed only.
function getComplaint(uint256 id) external view returns (Complaint memory);
function totalComplaints() external view returns (uint256); // == _nextId; enables pagination/discovery.

event ComplaintSubmitted(uint256 indexed id, address indexed reporter, bytes32 contentHash, uint64 createdAt);
event StatusUpdated(uint256 indexed id, Status indexed oldStatus, Status indexed newStatus, address updatedBy, uint64 updatedAt);

error EmptyContentHash();
error UnknownComplaint(uint256 id);
error InvalidTransition(Status from, Status to);
 // + OZ AccessControlUnauthorizedAccount / AccessControlBadConfirmation on access paths.
```

Behavioral notes: `submitComplaint` sets `Pending`, `createdAt = updatedAt = uint64(block.timestamp)`, emits `ComplaintSubmitted`, returns `_nextId++`. Mutators update `status` + `updatedAt` then emit `StatusUpdated` (checks-effects-interactions ordering even without external calls). `getComplaint` reverts on `id >= _nextId` instead of returning a zero-struct.

### 5 decisions that differ from (or sharpen) the current proposal

1. **Add `totalComplaints()` view.** Current spec has no discovery path besides event scanning from genesis. A counter getter is O(1), zero-risk, and the frontend + tests need it. (If the current code already exposes `_nextId`, rename/document it as `totalComplaints`.)
2. **Pin event shape with `updatedBy` + indexed statuses.** Current `StatusUpdated` is underspecified. Adding `address updatedBy` (the staff account) and indexing `oldStatus/newStatus` makes "who resolved what" answerable from logs — the core transparency claim — without extra storage.
3. **Forbid `Closed` as an `updateStatus` target explicitly** (revert `InvalidTransition`) and document `closeComplaint` as the *only* `→Closed` path. Current text implies this; make it a tested invariant so an enum-index mistake can never terminalize a case.
4. **Constructor validates both addresses nonzero and grants via `_grantRole`, granting nothing to `msg.sender` implicitly.** If the current draft uses `grantRole` externally or auto-trusts the deployer, change it — silent deployer privilege is a standard audit finding.
5. **Store `uint64` timestamps + document salt guidance for the hash.** Keep `bytes32` hash input as-is for the demo, but (a) keep `uint64(block.timestamp)` casts explicit, and (b) add a NatSpec/README note: production commitments should be `keccak256(abi.encode(salt, text))` with per-complaint random salt, and even then the claim is integrity/unlinkability — not confidentiality. This turns the biggest evaluator objection (§4) into a disclosed, reasoned tradeoff.

---

## References (primary sources)

* OpenZeppelin Contracts 5.x — Access Control (required cite): https://docs.openzeppelin.com/contracts/5.x/access-control
* OZ AccessControl source narrative (`_grantRole`, `DEFAULT_ADMIN_ROLE`, `DefaultAdminRules`): https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/master/docs/modules/ROOT/pages/access-control.adoc
* OZ `Ownable` / `Ownable2Step` (why single-owner is insufficient): https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/master/contracts/access/Ownable.sol · https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/master/contracts/access/Ownable2Step.sol
* OZ upgradeable-proxy guidance (Context7 `/openzeppelin/openzeppelin-contracts-upgradeable` + docs): https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable · https://docs.openzeppelin.com/upgrades-plugins/proxies
* Solidity 0.8.28 — contracts, visibility (`private` ≠ secret), modifiers, errors, checked arithmetic: https://docs.soliditylang.org/en/v0.8.28/contracts.html · https://docs.soliditylang.org/en/v0.8.28/control-structures.html · https://docs.soliditylang.org/en/v0.8.28/security-considerations.html
* Ethereum.org — security (RBAC vs Ownable, reentrancy, emergency stops, monitoring): https://ethereum.org/en/developers/docs/smart-contracts/security/
* EIP-1967 proxy slots: https://eips.ethereum.org/EIPS/eip-1967 · EIP-1822 UUPS pitfalls: https://eips.ethereum.org/EIPS/eip-1822
* SWC Registry (SWC-101 overflow, SWC-107 reentrancy, SWC-114 TOD, SWC-115 tx.origin, SWC-128 DoS, SWC-136 private data): https://swcregistry.io/ · https://swcregistry.io/docs/SWC-136/
* Consensys best practices (now pointer to SCSFG): https://consensysdiligence.github.io/smart-contract-best-practices/ (maintained successor: https://scsfg.io/ — cite if quoting mitigations)
* Context7 consultation performed: `resolve-library-id(OpenZeppelin Contracts)` → `/openzeppelin/openzeppelin-contracts`; `query-docs` on AccessControl grant/revoke semantics and UUPS-vs-Transparent tradeoffs (see §1.4/§2).

*Document status: research only. Implementation, tests, and deployment manifests live outside this file.*
