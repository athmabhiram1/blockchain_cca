// SPDX-License-Identifier: MIT
import { expect } from "chai";
import hre from "hardhat";

const { ethers } = await hre.network.create();

describe("ComplaintRegistry", function () {
  const hash1 = ethers.keccak256(ethers.toUtf8Bytes("leaking tap in hostel block B"));
  const hash2 = ethers.keccak256(ethers.toUtf8Bytes("grade dispute in CS201"));
  const hash3 = ethers.keccak256(ethers.toUtf8Bytes("mess food quality"));
  const noteText = "inspected, plumber assigned";
  const noteHash = ethers.keccak256(ethers.toUtf8Bytes(noteText));

  // Status: Pending=0, UnderReview=1, Resolved=2, Closed=3
  // Category: Academic=0, Hostel=1, Facility=2, FeesAdmin=3, Other=4

  async function deployRegistry() {
    const [deployer, admin, staff, student, other] = await ethers.getSigners();
    const contract = await ethers.deployContract("ComplaintRegistry", [
      admin.address,
      staff.address,
    ]);
    return { contract, deployer, admin, staff, student, other };
  }

  async function submitAs(student: any, contract: any, hash: string, category: number) {
    return contract.connect(student).submitComplaint(hash, category);
  }

  async function toResolved(contract: any, staff: any, student: any, hash: string, category: number) {
    await contract.connect(student).submitComplaint(hash, category);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
  }

  // ---- 1. constructor ----
  it("constructor rejects zero admin", async function () {
    const { contract, staff } = await deployRegistry();
    await expect(ethers.deployContract("ComplaintRegistry", [ethers.ZeroAddress, staff.address]))
      .to.be.revertedWithCustomError(contract, "ZeroAddress");
  });

  it("constructor rejects zero staff", async function () {
    const { contract, admin } = await deployRegistry();
    await expect(ethers.deployContract("ComplaintRegistry", [admin.address, ethers.ZeroAddress]))
      .to.be.revertedWithCustomError(contract, "ZeroAddress");
  });

  it("constructor rejects both zero", async function () {
    const { contract } = await deployRegistry();
    await expect(
      ethers.deployContract("ComplaintRegistry", [ethers.ZeroAddress, ethers.ZeroAddress]),
    )
      .to.be.revertedWithCustomError(contract, "ZeroAddress");
  });

  // ---- 2. roles granted ----
  it("deploy grants DEFAULT_ADMIN_ROLE to admin and STAFF_ROLE to staff", async function () {
    const { contract, deployer, admin, staff, student } = await deployRegistry();
    const DEFAULT_ADMIN_ROLE =
      "0x0000000000000000000000000000000000000000000000000000000000000000";
    const STAFF_ROLE = await contract.STAFF_ROLE();
    expect(await contract.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.equal(true);
    expect(await contract.hasRole(STAFF_ROLE, staff.address)).to.equal(true);
    expect(await contract.hasRole(DEFAULT_ADMIN_ROLE, deployer.address)).to.equal(false);
    expect(await contract.hasRole(STAFF_ROLE, deployer.address)).to.equal(false);
    expect(await contract.hasRole(STAFF_ROLE, student.address)).to.equal(false);
  });

  // ---- 3. grant / revoke ----
  it("admin can grantRole(STAFF_ROLE, other) and the new staff member can act", async function () {
    const { contract, admin, staff, student, other } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    await expect(contract.connect(admin).grantRole(STAFF_ROLE, other.address))
      .to.emit(contract, "RoleGranted")
      .withArgs(STAFF_ROLE, other.address, admin.address);
    expect(await contract.hasRole(STAFF_ROLE, other.address)).to.equal(true);
    await submitAs(student, contract, hash1, 1);
    await expect(contract.connect(other).updateStatus(1, 1)).to.emit(contract, "StatusUpdated");
    // original staff still works
    await expect(contract.connect(staff).updateStatus(1, 2)).to.emit(contract, "StatusUpdated");
  });

  it("admin can revokeRole and revoked staff loses updateStatus", async function () {
    const { contract, admin, staff, student } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    await submitAs(student, contract, hash1, 1);
    await contract.connect(staff).updateStatus(1, 1);
    await expect(contract.connect(admin).revokeRole(STAFF_ROLE, staff.address))
      .to.emit(contract, "RoleRevoked")
      .withArgs(STAFF_ROLE, staff.address, admin.address);
    expect(await contract.hasRole(STAFF_ROLE, staff.address)).to.equal(false);
    await expect(contract.connect(staff).updateStatus(1, 2)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
  });

  it("revoked staff loses every staff-only action, not just updateStatus", async function () {
    const { contract, admin, staff, student } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    await submitAs(student, contract, hash1, 1);
    await contract.connect(admin).revokeRole(STAFF_ROLE, staff.address);
    await expect(
      contract.connect(staff).closeComplaint(1),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(staff).reopenComplaint(1),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(staff).setAssignee(1, staff.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(staff).addRemark(1, noteHash, noteText),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
  });

  it("non-admin grantRole/revokeRole reverts (no self-promotion)", async function () {
    const { contract, admin, staff, student } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    await expect(
      contract.connect(student).grantRole(STAFF_ROLE, student.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(staff).revokeRole(STAFF_ROLE, staff.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    // roles unchanged: the attempts had no effect
    expect(await contract.hasRole(STAFF_ROLE, student.address)).to.equal(false);
    expect(await contract.hasRole(STAFF_ROLE, staff.address)).to.equal(true);
    expect(await contract.hasRole(await contract.DEFAULT_ADMIN_ROLE(), admin.address)).to.equal(true);
  });

  it("grantRole rejects the zero address for any role", async function () {
    const { contract, admin } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
    await expect(contract.connect(admin).grantRole(STAFF_ROLE, ethers.ZeroAddress))
      .to.be.revertedWithCustomError(contract, "ZeroAddress");
    await expect(contract.connect(admin).grantRole(DEFAULT_ADMIN_ROLE, ethers.ZeroAddress))
      .to.be.revertedWithCustomError(contract, "ZeroAddress");
  });

  it("last admin cannot renounce or be revoked; a second admin can be removed", async function () {
    const { contract, admin, other } = await deployRegistry();
    const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
    await expect(
      contract.connect(admin).renounceRole(DEFAULT_ADMIN_ROLE, admin.address),
    ).to.be.revertedWithCustomError(contract, "CannotRenounceLastAdmin");
    await expect(
      contract.connect(admin).revokeRole(DEFAULT_ADMIN_ROLE, admin.address),
    ).to.be.revertedWithCustomError(contract, "CannotRevokeLastAdmin");

    await contract.connect(admin).grantRole(DEFAULT_ADMIN_ROLE, other.address);
    expect(await contract.hasRole(DEFAULT_ADMIN_ROLE, other.address)).to.equal(true);
    // removing a non-last admin succeeds, leaving one admin
    await contract.connect(admin).revokeRole(DEFAULT_ADMIN_ROLE, other.address);
    expect(await contract.hasRole(DEFAULT_ADMIN_ROLE, other.address)).to.equal(false);
    // the remaining admin is protected again
    await expect(
      contract.connect(admin).renounceRole(DEFAULT_ADMIN_ROLE, admin.address),
    ).to.be.revertedWithCustomError(contract, "CannotRenounceLastAdmin");
  });

  it("a second admin may renounce; the last admin stays protected", async function () {
    const { contract, admin, other } = await deployRegistry();
    const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
    await contract.connect(admin).grantRole(DEFAULT_ADMIN_ROLE, other.address);
    await contract.connect(other).renounceRole(DEFAULT_ADMIN_ROLE, other.address);
    expect(await contract.hasRole(DEFAULT_ADMIN_ROLE, other.address)).to.equal(false);
    await expect(
      contract.connect(admin).revokeRole(DEFAULT_ADMIN_ROLE, admin.address),
    ).to.be.revertedWithCustomError(contract, "CannotRevokeLastAdmin");
  });

  // ---- 4. admin WITHOUT STAFF_ROLE cannot act ----
  it("admin WITHOUT STAFF_ROLE cannot update/close/reopen/setAssignee/addRemark", async function () {
    const { contract, admin, student, other } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(admin).updateStatus(1, 1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(contract.connect(admin).closeComplaint(1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(contract.connect(admin).reopenComplaint(1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(
      contract.connect(admin).setAssignee(1, other.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(admin).addRemark(1, noteHash, noteText),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
  });

  // ---- 5. student cannot act ----
  it("student cannot update/close/reopen/setAssignee/addRemark", async function () {
    const { contract, student, other } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(student).updateStatus(1, 1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(contract.connect(student).closeComplaint(1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(contract.connect(student).reopenComplaint(1)).to.be.revertedWithCustomError(
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await expect(
      contract.connect(student).setAssignee(1, other.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(
      contract.connect(student).addRemark(1, noteHash, noteText),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
  });

  // ---- 6. submit ----
  it("submitComplaint: IDs 1,2,3; Pending; reporter; category; timestamps; totalComplaints", async function () {
    const { contract, student } = await deployRegistry();
    expect(await contract.totalComplaints()).to.equal(0n);
    await submitAs(student, contract, hash1, 1);
    await submitAs(student, contract, hash2, 0);
    await submitAs(student, contract, hash3, 4);
    expect(await contract.totalComplaints()).to.equal(3n);
    const c1 = await contract.getComplaint(1);
    const c2 = await contract.getComplaint(2);
    const c3 = await contract.getComplaint(3);
    expect(c1.id).to.equal(1n);
    expect(c2.id).to.equal(2n);
    expect(c3.id).to.equal(3n);
    for (const c of [c1, c2, c3]) {
      expect(c.status).to.equal(0); // Pending
      expect(c.reporter).to.equal(student.address);
      expect(Number(c.createdAt)).to.be.greaterThan(0);
      expect(Number(c.updatedAt)).to.be.greaterThan(0);
    }
    expect(c1.contentHash).to.equal(hash1);
    expect(c1.category).to.equal(1);
    expect(c2.contentHash).to.equal(hash2);
    expect(c2.category).to.equal(0);
    expect(c3.contentHash).to.equal(hash3);
    expect(c3.category).to.equal(4);
    // assignee starts zero
    expect(c1.assignee).to.equal(ethers.ZeroAddress);
  });

  it("submitComplaint emits ComplaintSubmitted with correct args", async function () {
    const { contract, student } = await deployRegistry();
    const tx = await submitAs(student, contract, hash1, 1);
    const c = await contract.getComplaint(1);
    await expect(tx)
      .to.emit(contract, "ComplaintSubmitted")
      .withArgs(1n, student.address, 1, hash1, c.createdAt);
  });

  // ---- 7. empty hash ----
  it("zero hash reverts EmptyContentHash", async function () {
    const { contract, student } = await deployRegistry();
    await expect(
      contract.connect(student).submitComplaint(ethers.ZeroHash, 0),
    ).to.be.revertedWithCustomError(contract, "EmptyContentHash");
  });

  // ---- 8. unknown ----
  it("getComplaint(999) and getComplaint(0) revert UnknownComplaint", async function () {
    const { contract } = await deployRegistry();
    await expect(contract.getComplaint(999))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
    await expect(contract.getComplaint(0))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(0n);
  });

  // ---- 9. provider-only read ----
  it("getComplaint works via a provider-only contract (no signer)", async function () {
    const { contract, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 4);
    const addr = await contract.getAddress();
    const readOnly = new ethers.Contract(addr, contract.interface, ethers.provider);
    const c = await readOnly.getComplaint(1);
    expect(c.id).to.equal(1n);
    expect(c.reporter).to.equal(student.address);
    expect(c.contentHash).to.equal(hash1);
    expect(c.category).to.equal(4);
    expect(c.status).to.equal(0);
  });

  // ---- 10. legal transitions ----
  it("legal Pending->UnderReview emits StatusUpdated(old,new,actor)", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    const tx = await contract.connect(staff).updateStatus(1, 1);
    const c = await contract.getComplaint(1);
    await expect(tx)
      .to.emit(contract, "StatusUpdated")
      .withArgs(1n, 0, 1, staff.address, c.updatedAt);
    expect(c.status).to.equal(1);
  });

  it("legal UnderReview->Resolved emits StatusUpdated(old,new,actor)", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 2);
    await contract.connect(staff).updateStatus(1, 1);
    const tx = await contract.connect(staff).updateStatus(1, 2);
    const c = await contract.getComplaint(1);
    await expect(tx)
      .to.emit(contract, "StatusUpdated")
      .withArgs(1n, 1, 2, staff.address, c.updatedAt);
    expect(c.status).to.equal(2);
  });

  it("legal Resolved->Closed via closeComplaint emits StatusUpdated(old,new,actor)", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    const tx = await contract.connect(staff).closeComplaint(1);
    const c = await contract.getComplaint(1);
    await expect(tx)
      .to.emit(contract, "StatusUpdated")
      .withArgs(1n, 2, 3, staff.address, c.updatedAt);
    expect(c.status).to.equal(3);
  });

  // ---- 11. illegal transitions ----
  it("illegal skips revert: Pending->Resolved, Pending->Closed, UnderReview->Closed", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(staff).updateStatus(1, 2)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
    await expect(contract.connect(staff).updateStatus(1, 3)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
    await contract.connect(staff).updateStatus(1, 1);
    await expect(contract.connect(staff).updateStatus(1, 3)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
  });

  it("updateStatus(id, Closed) always reverts — even from Resolved", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await expect(contract.connect(staff).updateStatus(1, 3))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(2, 3);
  });

  it("same->same reverts InvalidTransition", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(staff).updateStatus(1, 0)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
    await contract.connect(staff).updateStatus(1, 1);
    await expect(contract.connect(staff).updateStatus(1, 1)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
    await contract.connect(staff).updateStatus(1, 2);
    await expect(contract.connect(staff).updateStatus(1, 2)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
  });

  it("Resolved->UnderReview via updateStatus reverts (must use reopenComplaint)", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await expect(contract.connect(staff).updateStatus(1, 1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(2, 1);
  });

  it("closeComplaint before Resolved reverts; close unknown reverts", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(staff).closeComplaint(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(0, 3);
    await contract.connect(staff).updateStatus(1, 1);
    await expect(contract.connect(staff).closeComplaint(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(1, 3);
    await expect(contract.connect(staff).closeComplaint(999))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  // ---- 12. reopen ----
  it("reopenComplaint: Resolved->UnderReview succeeds + event", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    const tx = await contract.connect(staff).reopenComplaint(1);
    const c = await contract.getComplaint(1);
    await expect(tx)
      .to.emit(contract, "StatusUpdated")
      .withArgs(1n, 2, 1, staff.address, c.updatedAt);
    expect(c.status).to.equal(1);
    // can resolve again after reopen
    await contract.connect(staff).updateStatus(1, 2);
    expect((await contract.getComplaint(1)).status).to.equal(2);
  });

  it("reopenComplaint from Pending/UnderReview reverts; Closed->UnderReview succeeds", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    // Pending
    await expect(contract.connect(staff).reopenComplaint(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(0, 1);
    await contract.connect(staff).updateStatus(1, 1);
    // UnderReview
    await expect(contract.connect(staff).reopenComplaint(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(staff).closeComplaint(1);
    // Closed can be reopened (appeal path)
    await contract.connect(staff).reopenComplaint(1);
    expect((await contract.getComplaint(1)).status).to.equal(1);
  });

  it("reopenComplaint unknown reverts UnknownComplaint", async function () {
    const { contract, staff } = await deployRegistry();
    await expect(contract.connect(staff).reopenComplaint(999))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  // ---- 13. setAssignee ----
  it("setAssignee: staff assigns another staff member, AssigneeSet args, stored", async function () {
    const { contract, admin, staff, student, other } = await deployRegistry();
    const STAFF_ROLE = await contract.STAFF_ROLE();
    await contract.connect(admin).grantRole(STAFF_ROLE, other.address);
    await submitAs(student, contract, hash1, 0);
    const tx = await contract.connect(staff).setAssignee(1, other.address);
    await expect(tx)
      .to.emit(contract, "AssigneeSet")
      .withArgs(1n, other.address, staff.address);
    expect((await contract.getComplaint(1)).assignee).to.equal(other.address);
  });

  it("setAssignee: non-staff assignee reverts NotStaff; zero unassigns", async function () {
    const { contract, staff, student, other } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(staff).setAssignee(1, other.address))
      .to.be.revertedWithCustomError(contract, "NotStaff")
      .withArgs(other.address);
    await contract.connect(staff).setAssignee(1, staff.address);
    expect((await contract.getComplaint(1)).assignee).to.equal(staff.address);
    await contract.connect(staff).setAssignee(1, ethers.ZeroAddress);
    expect((await contract.getComplaint(1)).assignee).to.equal(ethers.ZeroAddress);
  });

  it("setAssignee: student reverts; unknown reverts", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(
      contract.connect(student).setAssignee(1, staff.address),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(contract.connect(staff).setAssignee(999, staff.address))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  // ---- 14. addRemark ----
  it("addRemark: staff adds with keccak256(bytes(note)), RemarkAdded args", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(contract.connect(staff).addRemark(1, noteHash, noteText))
      .to.emit(contract, "RemarkAdded")
      .withArgs(1n, staff.address, noteHash, noteText);
  });

  it("addRemark: wrong hash reverts NoteHashMismatch", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    const wrong = ethers.keccak256(ethers.toUtf8Bytes("different"));
    await expect(
      contract.connect(staff).addRemark(1, wrong, noteText),
    ).to.be.revertedWithCustomError(contract, "NoteHashMismatch");
  });

  it("addRemark: empty note reverts EmptyNote; success advances updatedAt", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    const emptyHash = ethers.keccak256(ethers.toUtf8Bytes(""));
    await expect(
      contract.connect(staff).addRemark(1, emptyHash, ""),
    ).to.be.revertedWithCustomError(contract, "EmptyNote");
    const before = (await contract.getComplaint(1)).updatedAt;
    await ethers.provider.send("evm_increaseTime", [60]);
    await ethers.provider.send("evm_mine", []);
    await contract.connect(staff).addRemark(1, noteHash, noteText);
    expect((await contract.getComplaint(1)).updatedAt).to.be.greaterThan(before);
  });

  it("addRemark: note >500 bytes reverts NoteTooLong; 500 bytes succeeds; MAX_NOTE_LENGTH is 500", async function () {
    const { contract, staff, student } = await deployRegistry();
    expect(await contract.MAX_NOTE_LENGTH()).to.equal(500n);
    await submitAs(student, contract, hash1, 0);
    const tooLong = "a".repeat(501);
    const tooLongHash = ethers.keccak256(ethers.toUtf8Bytes(tooLong));
    await expect(
      contract.connect(staff).addRemark(1, tooLongHash, tooLong),
    ).to.be.revertedWithCustomError(contract, "NoteTooLong");
    const maxOk = "b".repeat(500);
    const maxOkHash = ethers.keccak256(ethers.toUtf8Bytes(maxOk));
    await expect(contract.connect(staff).addRemark(1, maxOkHash, maxOk))
      .to.emit(contract, "RemarkAdded")
      .withArgs(1n, staff.address, maxOkHash, maxOk);
  });

  it("addRemark: student reverts; unknown reverts", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await expect(
      contract.connect(student).addRemark(1, noteHash, noteText),
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
    await expect(contract.connect(staff).addRemark(999, noteHash, "x"))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  // ---- 15. requestAppeal ----
  it("requestAppeal: reporter on Resolved emits AppealRequested", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    const tx = await contract.connect(student).requestAppeal(1);
    const receipt: any = await tx.wait();
    const block: any = await ethers.provider.getBlock(receipt!.blockNumber);
    await expect(tx)
      .to.emit(contract, "AppealRequested")
      .withArgs(1n, student.address, BigInt(block!.timestamp));
  });

  it("requestAppeal: non-reporter reverts NotReporter", async function () {
    const { contract, staff, student, other } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await expect(contract.connect(other).requestAppeal(1)).to.be.revertedWithCustomError(
      contract,
      "NotReporter",
    );
  });

  it("requestAppeal from Pending/UnderReview reverts; Closed appeal succeeds", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    // Pending
    await expect(contract.connect(student).requestAppeal(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(0, 1);
    await contract.connect(staff).updateStatus(1, 1);
    // UnderReview
    await expect(contract.connect(student).requestAppeal(1))
      .to.be.revertedWithCustomError(contract, "InvalidTransition")
      .withArgs(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(staff).closeComplaint(1);
    // Closed can still be appealed
    await contract.connect(student).requestAppeal(1);
    expect((await contract.getComplaint(1)).appealRequested).to.equal(true);
  });

  it("requestAppeal unknown reverts UnknownComplaint", async function () {
    const { contract, student } = await deployRegistry();
    await expect(contract.connect(student).requestAppeal(999))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  it("requestAppeal twice reverts AppealPending", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(student).requestAppeal(1);
    await expect(contract.connect(student).requestAppeal(1))
      .to.be.revertedWithCustomError(contract, "AppealPending")
      .withArgs(1n);
  });

  it("closeComplaint with a pending appeal reverts AppealPending", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(student).requestAppeal(1);
    await expect(contract.connect(staff).closeComplaint(1))
      .to.be.revertedWithCustomError(contract, "AppealPending")
      .withArgs(1n);
  });

  it("reopenComplaint clears appealRequested", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 0);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(student).requestAppeal(1);
    expect((await contract.getComplaint(1)).appealRequested).to.equal(true);
    await contract.connect(staff).reopenComplaint(1);
    expect((await contract.getComplaint(1)).appealRequested).to.equal(false);
  });

  it("updateStatus unknown id reverts UnknownComplaint", async function () {
    const { contract, staff } = await deployRegistry();
    await expect(contract.connect(staff).updateStatus(999, 1))
      .to.be.revertedWithCustomError(contract, "UnknownComplaint")
      .withArgs(999n);
  });

  // ---- 16. closed readable ----
  it("closed status remains readable; terminal: further moves revert", async function () {
    const { contract, staff, student } = await deployRegistry();
    await submitAs(student, contract, hash1, 1);
    await contract.connect(staff).updateStatus(1, 1);
    await contract.connect(staff).updateStatus(1, 2);
    await contract.connect(staff).closeComplaint(1);
    const c = await contract.getComplaint(1);
    expect(c.status).to.equal(3);
    expect(c.reporter).to.equal(student.address);
    expect(c.contentHash).to.equal(hash1);
    await expect(contract.connect(staff).closeComplaint(1)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
    await expect(contract.connect(staff).updateStatus(1, 1)).to.be.revertedWithCustomError(
      contract,
      "InvalidTransition",
    );
  });
});
