import { hashText, saveComplaintText } from "./demoStorage.js";
import { CHAIN_ID, CONTRACT_ADDRESS, getReadContract, getReadProvider } from "./contract.js";

/** Frontend-only portable case file. Text travels with the user; chain stays source of truth. */
export function buildCaseFile({ id, category, text, contentHash, createdAt }) {
  return {
    v: 1,
    chainId: CHAIN_ID,
    contract: CONTRACT_ADDRESS,
    id: Number(id),
    category: Number(category),
    text: typeof text === "string" ? text : "",
    contentHash,
    createdAt: createdAt != null ? Number(createdAt) : null,
  };
}

export function downloadCaseFile(obj, onToast) {
  try {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `case-${obj.id}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
    onToast?.(`Case file case-${obj.id}.json downloaded.`, "status");
  } catch {
    onToast?.("Transaction failed. Could not create the case file.", "alert");
  }
}

/**
 * Validate + import a case file against the on-chain record.
 * Never overwrites a different on-chain record: recomputed hash must equal
 * BOTH the JSON contentHash AND the live on-chain contentHash.
 */
export async function importCaseFile(input, { chainId, addressHint } = {}) {
  let obj;
  if (typeof input === "string") {
    try {
      obj = JSON.parse(input);
    } catch {
      throw new Error("Import failed: file is not valid JSON.");
    }
  } else if (input && typeof input === "object") {
    obj = input;
  } else {
    throw new Error("Import failed: empty file.");
  }
  if (obj.v !== 1) throw new Error("Import failed: unsupported case file version (expected v: 1).");
  const id = Number(obj.id);
  if (!Number.isInteger(id) || id < 1) throw new Error("Import failed: missing or invalid complaint id.");
  if (typeof obj.text !== "string" || !obj.text.trim())
    throw new Error("Import failed: case file has no description text to restore.");
  if (Number(obj.chainId) !== Number(CHAIN_ID))
    throw new Error(
      `Import failed: case file is for chain ${obj.chainId}, this app uses ${CHAIN_ID}. Refusing to mix deployments.`
    );
  if (String(obj.contract || "").toLowerCase() !== String(CONTRACT_ADDRESS).toLowerCase())
    throw new Error("Import failed: case file contract does not match VITE_CONTRACT_ADDRESS. Refusing to mix deployments.");
  const recomputed = hashText(obj.text.trim());
  if (String(obj.contentHash || "").toLowerCase() !== recomputed.toLowerCase())
    throw new Error("Import failed: text does not reproduce the file's contentHash. File may be edited or corrupt.");
  // Live on-chain check
  const provider = getReadProvider();
  const contract = getReadContract(provider);
  let onchain;
  try {
    const { normalizeComplaint } = await import("./contract.js");
    onchain = normalizeComplaint(await contract.getComplaint(id));
  } catch {
    throw new Error("No complaint found with that ID.");
  }
  if (String(onchain.contentHash).toLowerCase() !== recomputed.toLowerCase())
    throw new Error(
      "Import failed: text does not match the on-chain fingerprint for this ID. Never overwriting a different on-chain record."
    );
  const saved = saveComplaintText(String(chainId ?? CHAIN_ID), addressHint ?? onchain.reporter ?? "import", id, obj.text.trim());
  return { id, text: obj.text.trim(), onchain, saved };
}
