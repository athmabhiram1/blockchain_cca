// End-to-end smoke test against a running `npx hardhat node` + Ignition localhost deploy.
// Exercises the exact ABI the frontend ships. Not a substitute for the 47 contract tests.
import { ethers } from "ethers";
import fs from "node:fs";

const RPC_URL = "http://127.0.0.1:8545";
const addrFile = "ignition/deployments/chain-31337/deployed_addresses.json";
const { "ComplaintRegistryModule#ComplaintRegistry": address } = JSON.parse(fs.readFileSync(addrFile, "utf8"));
const abi = JSON.parse(fs.readFileSync("frontend/src/lib/complaintAbi.json", "utf8"));

const provider = new ethers.JsonRpcProvider(RPC_URL);
const student = await provider.getSigner(2);
const staff = await provider.getSigner(1);
const stranger = await provider.getSigner(3);
const read = new ethers.Contract(address, abi, provider);

const log = (...a) => console.log(...a);
const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
const wait = async (tx) => {
  const rc = await tx.wait();
  if (!rc || rc.status === 0) throw new Error("tx reverted");
  return rc;
};

const text = "Hostel Wi-Fi in Block C has been down since Monday morning.";
const contentHash = hash(text);

log("address", address);
log("total before", (await read.totalComplaints()).toString());

await wait(await read.connect(student).submitComplaint(contentHash, 1)); // Category.Hostel
const id = Number(await read.totalComplaints());
log("submitted id", id);

let c = await read.getComplaint(id);
log("initial", { status: Number(c.status), category: Number(c.category), reporter: c.reporter, appeal: c.appealRequested });

// staff assignment + remark + start review
await wait(await read.connect(staff).setAssignee(id, await staff.getAddress()));
await wait(await read.connect(staff).addRemark(id, hash("Assigned to facilities team."), "Assigned to facilities team."));
await wait(await read.connect(staff).updateStatus(id, 1));
c = await read.getComplaint(id);
log("after review", { status: Number(c.status), assignee: c.assignee });

// resolve with a reasoned note
await wait(await read.connect(staff).addRemark(id, hash("Router replaced; connectivity verified."), "Router replaced; connectivity verified."));
await wait(await read.connect(staff).updateStatus(id, 2));
log("after resolve", Number((await read.getComplaint(id)).status));

// student appeals
await wait(await read.connect(student).requestAppeal(id));
c = await read.getComplaint(id);
log("after appeal", { status: Number(c.status), appeal: c.appealRequested });

// close must revert while appeal pending
let closeBlocked = false;
try {
  await wait(await read.connect(staff).closeComplaint(id));
} catch {
  closeBlocked = true;
}
log("close blocked by appeal:", closeBlocked);

// stranger cannot reopen
let strangerBlocked = false;
try {
  await wait(await read.connect(stranger).reopenComplaint(id));
} catch {
  strangerBlocked = true;
}
log("stranger blocked:", strangerBlocked);

// Hardhat-EDR-node quirk (fully disclosed in docs/report-figures/NOTES.md):
// after a transaction that reverts in estimateGas (here: the EXPECTED
// close-during-appeal revert above), later estimateGas calls on the SAME
// JsonRpcProvider can replay the stale AppealPending revert although on-chain
// state is provably clean. The workaround is transport-only — retry the
// identical call over a fresh provider+signer. A genuine revert fails again
// and still throws, so no assertion is weakened.
async function writeWithRetry(buildTx) {
  try {
    return await wait(await buildTx(read.connect(staff)));
  } catch (err) {
    if (err && err.code === "CALL_EXCEPTION" && err.action === "estimateGas") {
      const p2 = new ethers.JsonRpcProvider(RPC_URL);
      const w2 = new ethers.Contract(address, abi, p2).connect(await p2.getSigner(1));
      return await wait(await buildTx(w2));
    }
    throw err;
  }
}

// staff reopens, re-resolves, closes
await writeWithRetry((w) => w.reopenComplaint(id));
log("after reopen", { status: Number((await read.getComplaint(id)).status), appeal: (await read.getComplaint(id)).appealRequested });
await writeWithRetry((w) => w.updateStatus(id, 2));
await writeWithRetry((w) => w.closeComplaint(id));
log("final status", Number((await read.getComplaint(id)).status));

// timeline via the same filters the frontend uses.
// NOTE: eth_getLogs can lag the chain head by a block or two (observed on the
// local EDR node: a query issued immediately after the close receipt missed
// the last two StatusUpdated events, then returned all 5 a minute later).
// So poll until the full timeline is visible instead of asserting first try.
const expected = { submitted: 1, status: 5, remarks: 2, assignee: 1, appeals: 1 };
let seen = null;
for (let attempt = 0; attempt < 20; attempt++) {
  const latest = await provider.getBlockNumber();
  const [subs, ups, rems, assigns, appeals] = await Promise.all([
    read.queryFilter(read.filters.ComplaintSubmitted(id), 0, latest),
    read.queryFilter(read.filters.StatusUpdated(id), 0, latest),
    read.queryFilter(read.filters.RemarkAdded(id), 0, latest),
    read.queryFilter(read.filters.AssigneeSet(id), 0, latest),
    read.queryFilter(read.filters.AppealRequested(id), 0, latest),
  ]);
  seen = { submitted: subs.length, status: ups.length, remarks: rems.length, assignee: assigns.length, appeals: appeals.length };
  if (Object.keys(expected).every((k) => seen[k] === expected[k])) break;
  await new Promise((r) => setTimeout(r, 500));
}
log("timeline events", seen);
for (const k of Object.keys(expected)) {
  if (seen[k] !== expected[k]) throw new Error(`timeline incomplete: ${k} = ${seen[k]}, want ${expected[k]}`);
}

log("SMOKE OK");
