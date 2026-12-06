// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title ComplaintRegistry
/// @notice Seminar demo: students file a complaint content hash, authorized
///         staff advance it through a fixed status machine, and every change
///         is emitted as an event for an off-chain audit timeline.
/// @dev Holds no ETH and makes no external calls. Complaint text stays
///      off-chain; only its keccak256 digest is stored. `Closed` is an
///      administrative state, not a legal determination.
contract ComplaintRegistry is AccessControl {
    /// @notice Lifecycle states. Transitions are enforced by this contract.
    enum Status { Pending, UnderReview, Resolved, Closed }

    /// @notice Filing category, used only for routing/filtering.
    enum Category { Academic, Hostel, Facility, FeesAdmin, Other }

    /// @notice On-chain record. `contentHash` is keccak256 of the off-chain text.
    struct Complaint {
        uint256 id;
        address reporter;
        bytes32 contentHash;
        Category category;
        Status status;
        address assignee;
        uint64 createdAt;
        uint64 updatedAt;
        bool appealRequested;
    }

    /// @notice Maximum UTF-8 byte length of a staff remark.
    uint256 public constant MAX_NOTE_LENGTH = 500;

    /// @notice Role allowed to triage, assign, remark, resolve, close, and reopen.
    bytes32 public constant STAFF_ROLE = keccak256("STAFF_ROLE");

    uint256 private _nextId = 1;
    uint256 private _adminCount;
    mapping(uint256 => Complaint) private _complaints;

    error ZeroAddress();
    error EmptyContentHash();
    error UnknownComplaint(uint256 id);
    error InvalidTransition(Status from, Status to);
    error NotReporter();
    error NoteTooLong();
    error NoteHashMismatch();
    error AppealPending(uint256 id);
    error EmptyNote();
    error NotStaff(address account);
    error CannotRevokeLastAdmin();
    error CannotRenounceLastAdmin();

    event ComplaintSubmitted(uint256 indexed id, address indexed reporter, Category indexed category, bytes32 contentHash, uint64 createdAt);
    event StatusUpdated(uint256 indexed id, Status oldStatus, Status newStatus, address indexed actor, uint64 updatedAt);
    event RemarkAdded(uint256 indexed id, address indexed author, bytes32 noteHash, string note);
    event AssigneeSet(uint256 indexed id, address indexed assignee, address indexed actor);
    event AppealRequested(uint256 indexed id, address indexed reporter, uint64 requestedAt);

    /// @dev Reverts unless `id` names a complaint that has already been filed.
    modifier onlyExisting(uint256 id) {
        if (id == 0 || id >= _nextId) revert UnknownComplaint(id);
        _;
    }

    /// @param initialAdmin Address receiving DEFAULT_ADMIN_ROLE (may grant/revoke staff).
    /// @param initialStaff Address receiving STAFF_ROLE (may triage complaints).
    constructor(address initialAdmin, address initialStaff) {
        if (initialAdmin == address(0) || initialStaff == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(STAFF_ROLE, initialStaff);
        _adminCount = 1;
    }

    /// @notice Grants `role` to `account`; the zero address is rejected.
    function grantRole(bytes32 role, address account) public override {
        if (account == address(0)) revert ZeroAddress();
        bool newAdmin = role == DEFAULT_ADMIN_ROLE && !hasRole(role, account);
        super.grantRole(role, account);
        if (newAdmin) _adminCount += 1;
    }

    /// @notice Revokes `role` from `account`; the last admin cannot be removed.
    function revokeRole(bytes32 role, address account) public override {
        bool wasAdmin = role == DEFAULT_ADMIN_ROLE && hasRole(role, account);
        if (wasAdmin && _adminCount <= 1) revert CannotRevokeLastAdmin();
        super.revokeRole(role, account);
        if (wasAdmin) _adminCount -= 1;
    }

    /// @notice Renounces `role`; the last admin cannot renounce.
    function renounceRole(bytes32 role, address callerConfirmation) public override {
        bool wasAdmin = role == DEFAULT_ADMIN_ROLE && hasRole(role, callerConfirmation);
        if (wasAdmin && _adminCount <= 1) revert CannotRenounceLastAdmin();
        super.renounceRole(role, callerConfirmation);
        if (wasAdmin) _adminCount -= 1;
    }

    /// @notice Files a new complaint in `Pending`; returns its sequential id.
    /// @dev The ABI decoder rejects a `category` outside the enum range.
    function submitComplaint(bytes32 contentHash, Category category) external returns (uint256 id) {
        if (contentHash == bytes32(0)) revert EmptyContentHash();
        id = _nextId++;
        uint64 ts = uint64(block.timestamp);
        _complaints[id] = Complaint(id, msg.sender, contentHash, category, Status.Pending, address(0), ts, ts, false);
        emit ComplaintSubmitted(id, msg.sender, category, contentHash, ts);
    }

    /// @notice Moves a complaint Pending→UnderReview or UnderReview→Resolved.
    function updateStatus(uint256 id, Status newStatus) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        Complaint storage c = _complaints[id];
        Status old = c.status;
        bool legal = (old == Status.Pending && newStatus == Status.UnderReview)
                  || (old == Status.UnderReview && newStatus == Status.Resolved);
        if (!legal) revert InvalidTransition(old, newStatus);
        c.status = newStatus;
        c.updatedAt = uint64(block.timestamp);
        emit StatusUpdated(id, old, newStatus, msg.sender, c.updatedAt);
    }

    /// @notice Closes a resolved complaint unless an appeal is pending.
    function closeComplaint(uint256 id) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        Complaint storage c = _complaints[id];
        Status old = c.status;
        if (old != Status.Resolved) revert InvalidTransition(old, Status.Closed);
        if (c.appealRequested) revert AppealPending(id);
        c.status = Status.Closed;
        c.updatedAt = uint64(block.timestamp);
        emit StatusUpdated(id, old, Status.Closed, msg.sender, c.updatedAt);
    }

    /// @notice Reopens a resolved or closed complaint to UnderReview and clears any appeal.
    function reopenComplaint(uint256 id) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        Complaint storage c = _complaints[id];
        Status old = c.status;
        if (old != Status.Resolved && old != Status.Closed) revert InvalidTransition(old, Status.UnderReview);
        c.status = Status.UnderReview;
        c.appealRequested = false;
        c.updatedAt = uint64(block.timestamp);
        emit StatusUpdated(id, old, Status.UnderReview, msg.sender, c.updatedAt);
    }

    /// @notice Assigns a complaint to a staff member, or to address(0) to unassign.
    function setAssignee(uint256 id, address assignee) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        Complaint storage c = _complaints[id];
        if (assignee != address(0) && !hasRole(STAFF_ROLE, assignee)) revert NotStaff(assignee);
        c.assignee = assignee;
        c.updatedAt = uint64(block.timestamp);
        emit AssigneeSet(id, assignee, msg.sender);
    }

    /// @notice Appends a staff remark; `noteHash` must equal keccak256(bytes(note)).
    function addRemark(uint256 id, bytes32 noteHash, string calldata note) external onlyRole(STAFF_ROLE) onlyExisting(id) {
        Complaint storage c = _complaints[id];
        uint256 len = bytes(note).length;
        if (len == 0) revert EmptyNote();
        if (len > MAX_NOTE_LENGTH) revert NoteTooLong();
        if (keccak256(bytes(note)) != noteHash) revert NoteHashMismatch();
        c.updatedAt = uint64(block.timestamp);
        emit RemarkAdded(id, msg.sender, noteHash, note);
    }

    /// @notice Lets the reporter flag a resolved or closed complaint for review.
    function requestAppeal(uint256 id) external onlyExisting(id) {
        Complaint storage c = _complaints[id];
        if (c.reporter != msg.sender) revert NotReporter();
        if (c.status != Status.Resolved && c.status != Status.Closed) revert InvalidTransition(c.status, Status.UnderReview);
        if (c.appealRequested) revert AppealPending(id);
        c.appealRequested = true;
        c.updatedAt = uint64(block.timestamp);
        emit AppealRequested(id, msg.sender, c.updatedAt);
    }

    /// @notice Returns the current record; reverts for unknown ids.
    function getComplaint(uint256 id) external view onlyExisting(id) returns (Complaint memory) {
        return _complaints[id];
    }

    /// @notice Number of complaints filed so far.
    function totalComplaints() external view returns (uint256) {
        return _nextId - 1;
    }
}
