// SPDX-License-Identifier: MIT
import { expect } from "chai";
import hre from "hardhat";

const { ethers } = await hre.network.create();

/** Deterministic PRNG so a failure is reproducible. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rng: () => number, n: number) => Math.floor(rng() * n);

describe("ComplaintRegistry invariants", function () {
  it("random action sequences never reach an illegal state", async function () {
    this.timeout(180000);

    const [, admin, staff, student, other] = await ethers.getSigners();
    const contract = await ethers.deployContract("ComplaintRegistry", [
      admin.address,
      staff.address,
    ]);

    const N = 5;
    const reporters = [student, other, student, other, student];
    const hashes = Array.from({ length: N }, (_, i) =>
      ethers.keccak256(ethers.toUtf8Bytes(`invariant case ${i + 1}`))
    );

    for (let i = 0; i < N; i++) {
      await contract.connect(reporters[i]).submitComplaint(hashes[i], i % 5);
    }
    let expectedTotal = N;
    const STAFF_ROLE = await contract.STAFF_ROLE();

    const rng = mulberry32(0xc0ffee);
    const note = "staff action note";
    const noteHash = ethers.keccak256(ethers.toUtf8Bytes(note));

    // Illegal calls are expected to revert; the fuzz treats reverts as valid outcomes.
    const call = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch {
        /* expected revert */
      }
    };

    for (let step = 0; step < 250; step++) {
      const id = 1 + randInt(rng, expectedTotal);
      const action = randInt(rng, 12);

      if (action === 0) {
        await call(() => contract.connect(staff).updateStatus(id, randInt(rng, 4)));
      } else if (action === 1) {
        await call(() => contract.connect(staff).closeComplaint(id));
      } else if (action === 2) {
        await call(() => contract.connect(staff).reopenComplaint(id));
      } else if (action === 3) {
        await call(() =>
          contract
            .connect(staff)
            .setAssignee(id, rng() < 0.5 ? staff.address : ethers.ZeroAddress)
        );
      } else if (action === 4) {
        await call(() => contract.connect(staff).addRemark(id, noteHash, note));
      } else if (action === 5) {
        await call(() => contract.connect(reporters[id - 1]).requestAppeal(id));
      } else if (action === 6) {
        await call(() => contract.connect(student).updateStatus(id, 1));
      } else if (action === 7) {
        await call(() => contract.connect(other).addRemark(id, noteHash, note));
      } else if (action === 8) {
        // privilege path: admin grants staff, attacker attempts self-promotion
        await call(() => contract.connect(admin).grantRole(STAFF_ROLE, other.address));
        await call(() => contract.connect(student).grantRole(STAFF_ROLE, student.address));
      } else if (action === 9) {
        // privilege path: admin revokes, non-admin attempts revoke
        await call(() => contract.connect(admin).revokeRole(STAFF_ROLE, other.address));
        await call(() => contract.connect(student).revokeRole(STAFF_ROLE, staff.address));
      } else if (action === 10) {
        // spam path: extra submissions from rotating reporters always succeed
        const extra = reporters[randInt(rng, reporters.length)];
        const h = ethers.keccak256(ethers.toUtf8Bytes(`invariant spam ${step}`));
        try {
          await contract.connect(extra).submitComplaint(h, randInt(rng, 5));
          expectedTotal += 1;
          reporters.push(extra);
          hashes.push(h);
        } catch {
          /* expected revert (never for nonzero hash, kept for symmetry) */
        }
      } else {
        await call(() => contract.connect(student).requestAppeal(id));
      }

      // ---- invariants that must hold after every action ----
      expect(await contract.totalComplaints()).to.equal(BigInt(expectedTotal));
      // self-promotion never succeeds: student can only appeal, never gain staff
      expect(await contract.hasRole(STAFF_ROLE, student.address)).to.equal(false);

      for (let cid = 1; cid <= expectedTotal; cid++) {
        const c = await contract.getComplaint(cid);
        const status = Number(c.status);

        expect(status).to.be.greaterThanOrEqual(0);
        expect(status).to.be.lessThanOrEqual(3);
        expect(c.id).to.equal(BigInt(cid));
        expect(c.contentHash).to.equal(hashes[cid - 1]);
        expect(c.reporter).to.equal(reporters[cid - 1].address);
        expect(Number(c.createdAt)).to.be.lessThanOrEqual(Number(c.updatedAt));

        // An appeal only exists on a Resolved or Closed case.
        if (c.appealRequested) {
          expect(
            status === 2 || status === 3,
            "appealRequested must imply Resolved or Closed"
          ).to.equal(true);
        }
        // Pending/UnderReview can never carry a pending appeal.
        if (status === 0 || status === 1) {
          expect(
            c.appealRequested,
            "Pending/UnderReview cannot carry an appeal"
          ).to.equal(false);
        }
      }
    }
  });
});
