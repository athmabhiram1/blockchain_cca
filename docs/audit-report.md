# Smart Contract Security Audit — `ComplaintRegistry`

**Date:** 2026-12-06
**Scope:** `contracts/ComplaintRegistry.sol` (Solidity 0.8.28, OpenZeppelin Contracts 5.6.1 `AccessControl`)
**Out of scope:** frontend, wallet/keystore handling, OpenZeppelin library internals, deployment infrastructure.

## 1. Executive summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 0 |
| Low | 0 |
| Informational / accepted risk | 9 |

The contract is a single, non-upgradeable registry with no ETH handling and no external calls. The state machine is explicit, every privileged action is role-gated, and the last-admin lockout and non-staff assignee cases are blocked in code. Verification performed:

- **47 tests passing** (`npx hardhat test`).
- **100.00% line / 100.00% statement coverage** (`npx hardhat test --coverage`).
- **Deterministic invariant test**: 250 random action sequences over 5 complaints, asserting no illegal state is ever reachable.
- **Slither 0.11.6**: `0 result(s) found` across 102 detectors.

No critical, high, medium, or low findings were identified.

## 2. Architecture reviewed

- Single `ComplaintRegistry` contract; **no proxy**, **no `delegatecall`**, **no `selfdestruct`**, **no ETH receive/fallback**, **no external calls**.
- On-chain record: `id`, `reporter`, `contentHash`, `category`, `status`, `assignee`, `createdAt`, `updatedAt`, `appealRequested`.
- Off-chain: complaint text. On-chain: only its `keccak256` digest.
- Audit trail: events (`ComplaintSubmitted`, `StatusUpdated`, `RemarkAdded`, `AssigneeSet`, `AppealRequested`), not an unbounded storage array.
- Roles: `DEFAULT_ADMIN_ROLE` manages `STAFF_ROLE`; `STAFF_ROLE` triages. Admin is deliberately not staff by default.

## 3. Invariants

These are asserted by tests and by the invariant suite after every random action:

1. `totalComplaints() == _nextId - 1`; IDs are sequential from 1.
2. `status ∈ {Pending, UnderReview, Resolved, Closed}`.
3. `id`, `reporter`, `contentHash`, and `createdAt` never change after submission.
4. `createdAt <= updatedAt`.
5. `appealRequested == true` implies `status ∈ {Resolved, Closed}`.
6. `status ∈ {Pending, UnderReview}` implies `appealRequested == false`.
7. Only `STAFF_ROLE` can call `updateStatus`, `closeComplaint`, `reopenComplaint`, `setAssignee`, `addRemark`.
8. Only the reporter can call `requestAppeal`.
9. The last `DEFAULT_ADMIN_ROLE` holder cannot be revoked or renounce.
10. A non-zero `assignee` must hold `STAFF_ROLE`.

## 4. Findings

### 4.1 Code-level hardening already applied

| ID | Issue | Resolution |
|---|---|---|
| H-1 | `grantRole` could grant a role to `address(0)` | Override rejects `ZeroAddress` |
| H-2 | Last admin could be revoked or renounce, bricking role management | `CannotRevokeLastAdmin` / `CannotRenounceLastAdmin`; `_adminCount` maintained |
| H-3 | `setAssignee` accepted any address, including non-staff | Reverts `NotStaff(account)` unless `assignee == address(0)` (unassign) or holds `STAFF_ROLE` |
| H-4 | Empty staff remark could be recorded | Reverts `EmptyNote` |
| H-5 | `addRemark` did not advance `updatedAt` | Now sets `updatedAt = uint64(block.timestamp)` |
| H-6 | Existence check used `c.id == 0` sentinel (Slither false positives, fragile) | `onlyExisting(id)` modifier checks `id == 0 || id >= _nextId` on every read/write |

### 4.2 Accepted informational risks

| ID | Observation | Why accepted | Production mitigation |
|---|---|---|---|
| I-1 | **Free submission**: any wallet can file unlimited complaints | Demo scope; no token/stake/allowlist | Rate limit, identity binding, or fee |
| I-2 | **Public staff remarks**: `RemarkAdded` emits raw text | Accountability requires legible decisions | Encrypt or store off-chain with a hash; PII policy |
| I-3 | **Hash is not secrecy**: short text can be brute-forced from `contentHash` | Integrity is the stated goal | Salted hash / commitment; still only unlinkability |
| I-4 | **Reporter-to-case linkage is public** | Inherent to a transparent ledger | Pseudonymous identity layer or ZK proof |
| I-5 | **Single-admin governance** | Seminar demo; no multisig | Multisig + timelock |
| I-6 | **No upgradeability** | Deliberate; avoids proxy storage risk | Redeploy + migration, or audited proxy |
| I-7 | **Contract cannot require a resolution note** | A note is an event, not stored state; requiring one needs extra storage/logic | Enforce in UI (done) or store a `resolutionHash` |
| I-8 | **Remarks allowed after `Closed`** | Useful for appeal responses and post-closure notes | Restrict by policy if required |
| I-9 | **`addRemark` is O(1) but stores up to 500 bytes in an event** | Bounded by `MAX_NOTE_LENGTH`; no unbounded loop | Smaller cap or hash-only event |

## 5. Static analysis (Slither)

Installed `slither-analyzer 0.11.6` and `solc 0.8.28` (`solc-select`). Command:

```bash
slither contracts/ComplaintRegistry.sol \
  --solc-remaps "@openzeppelin/=node_modules/@openzeppelin/" \
  --solc-args "--base-path . --include-path node_modules --evm-version cancun" \
  --filter-paths "node_modules" --exclude-dependencies
```

Result: **`0 result(s) found`** (102 detectors).

Before the `onlyExisting` refactor, Slither reported two findings on the `c.id == 0` sentinel (`incorrect-equality`, `timestamp`). Both were false positives, and the refactor removed the pattern rather than suppressing it.

## 6. Test evidence

`npx hardhat test` → **47 passing, 0 failing**.

Coverage (`npx hardhat test --coverage`):

```text
contracts\ComplaintRegistry.sol   Line 100.00%   Statement 100.00%   Uncovered: -
```

The suite covers: constructor zero checks; role grant/revoke/renounce; last-admin protection; non-admin grant/revoke reverts; revoked staff denied every staff action; admin-without-staff and student denials; sequential IDs; zero hash; unknown/zero IDs; provider-only reads; every legal transition and event; every illegal skip/repeat; `updateStatus(id, Closed)` revert; close-before-resolve; reopen from `Resolved` and `Closed`; appeal rules (reporter-only, duplicate, pending-blocks-close, reopen-clears); assignee staff check and unassign; remark empty/too-long/hash-mismatch; closed readability.

The invariant suite (`test/Invariants.test.ts`) uses a fixed seed (`0xc0ffee`), 5 complaints, and 250 random actions, including unauthorized calls, role grant/revoke attempts (admin grants, student self-promotion, student revokes), and submission spam, and re-checks all invariants after each action. An explicit invariant asserts the student never holds `STAFF_ROLE`.

Gate review (read-only, post-verification) returned PASS with four non-blocking items, all closed: non-admin grant/revoke revert tests added; revoked-staff denial extended to close/reopen/setAssignee/addRemark; fuzz now covers grant/revoke and spam; the "contentHash re-checked on read" wording corrected to state verification is off-chain (contract returns the stored hash; the frontend compares).

## 7. Manual review checklist

- **Reentrancy**: not applicable — no ETH and no external calls.
- **Arithmetic**: Solidity 0.8.28 checked math; `_nextId` and `_adminCount` cannot realistically overflow.
- **Access control**: `onlyRole(STAFF_ROLE)` on all triage functions; `DEFAULT_ADMIN_ROLE` only manages roles.
- **State machine**: explicit legal transitions; `updateStatus(id, Closed)` always reverts; `closeComplaint` is the only path to `Closed`.
- **Appeal integrity**: `appealRequested` blocks close; reopen clears it; duplicate appeals revert.
- **Role lockout**: last admin protected on both `revokeRole` and `renounceRole`.
- **Zero addresses**: constructor and `grantRole` reject; `setAssignee(0)` is the documented unassign.
- **Unknown IDs**: `onlyExisting` guards every read and write.
- **Event integrity**: `StatusUpdated` carries old/new status and actor; `RemarkAdded` carries `noteHash` and note; `AssigneeSet` carries actor.
- **Enum range**: the ABI decoder rejects out-of-range `Status`/`Category` values; documented in NatSpec.
- **DoS**: no unbounded loops; `addRemark` is capped at 500 bytes; `getComplaint` is O(1).
- **Timestamp**: `uint64(block.timestamp)` is safe for any realistic horizon.

## 8. Residual risk acceptance

The remaining risks are product/policy risks, not contract vulnerabilities: free submission, public metadata, hash guessability, single-admin governance, and no upgrade path. They are acceptable for a synthetic seminar demo and are disclosed in `docs/security-notes.md` and the README. None can be used to change a complaint's status without `STAFF_ROLE`, forge a transition, or corrupt another complaint's record.

## 9. Deployment security checklist

- [ ] `initialAdmin` and `initialStaff` are non-zero, valid, and **distinct** addresses.
- [ ] Admin and staff keys are separate; the deployer key is not reused as either if possible.
- [ ] Localhost dry run passes (`npx hardhat node` + Ignition + smoke script).
- [ ] `npx hardhat build --build-profile production` succeeds before verifying.
- [ ] `npx hardhat verify --network sepolia <address> <initialAdmin> <initialStaff>` succeeds.
- [ ] Record address, deploy transaction, deploy block, compiler settings, and verification URL in `deployments/sepolia.json`.
- [ ] Set `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`, `VITE_DEPLOYMENT_BLOCK`, `VITE_RPC_URL`.
- [ ] Rehearse the rejected-unauthorized-update case on the deployed contract.
- [ ] Freeze code 2–4 hours before the demo.

## 10. Reproduce

```bash
npx hardhat test
npx hardhat test --coverage
node scripts/export-abi.mjs
slither contracts/ComplaintRegistry.sol \
  --solc-remaps "@openzeppelin/=node_modules/@openzeppelin/" \
  --solc-args "--base-path . --include-path node_modules --evm-version cancun" \
  --filter-paths "node_modules" --exclude-dependencies
```
