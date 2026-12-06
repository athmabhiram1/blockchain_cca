import { ethers } from "ethers";
import abi from "./complaintAbi.json";

export const CONTRACT_ADDRESS = (import.meta.env.VITE_CONTRACT_ADDRESS || "").trim();
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 11155111);
export const DEPLOY_BLOCK = Number(import.meta.env.VITE_DEPLOYMENT_BLOCK || 0);
export const RPC_URL = (import.meta.env.VITE_RPC_URL || "").trim();
export const SEPOLIA_HEX = "0xaa36a7";
export const PUBLIC_FALLBACK_RPC = "https://ethereum-sepolia-rpc.publicnode.com";

export const STATUS_NAMES = ["Pending", "UnderReview", "Resolved", "Closed"];
export const CATEGORY_NAMES = ["Academic", "Hostel", "Facility", "FeesAdmin", "Other"];
export const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

export const SEPOLIA_PARAMS = {
  chainId: SEPOLIA_HEX,
  chainName: "Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
  blockExplorerUrls: ["https://sepolia.etherscan.io"],
};

export function configError() {
  if (!CONTRACT_ADDRESS || !/^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS)) {
    return "Contract address is not configured. Set VITE_CONTRACT_ADDRESS and rebuild.";
  }
  if (!Number.isInteger(DEPLOY_BLOCK) || DEPLOY_BLOCK <= 0) {
    return "Deployment block is not configured. Set VITE_DEPLOYMENT_BLOCK to the contract's deploy block and rebuild.";
  }
  return null;
}

export function hasInjectedWallet() {
  return typeof window !== "undefined" && !!window.ethereum;
}

/** Read-only provider: keyed RPC first, injected wallet second, public fallback last. Never throws for missing wallet. */
export function getReadProvider() {
  if (RPC_URL) {
    try {
      return new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID);
    } catch {
      /* fall through */
    }
  }
  if (hasInjectedWallet()) {
    try {
      return new ethers.BrowserProvider(window.ethereum);
    } catch {
      /* fall through */
    }
  }
  try {
    return new ethers.JsonRpcProvider(PUBLIC_FALLBACK_RPC, CHAIN_ID);
  } catch {
    return ethers.getDefaultProvider("sepolia");
  }
}

export function rpcHealthLabel() {
  if (RPC_URL) return "keyed RPC (VITE_RPC_URL)";
  if (hasInjectedWallet()) return "injected wallet (read-only)";
  return "public fallback RPC";
}

export function getReadContract(provider) {
  const err = configError();
  if (err) throw new Error(err);
  return new ethers.Contract(CONTRACT_ADDRESS, abi, provider ?? getReadProvider());
}

/** Write path: MetaMask -> BrowserProvider -> Signer -> Contract. */
export async function getSignerInfo() {
  if (!hasInjectedWallet()) throw new Error("No wallet detected — you can still track a complaint by ID.");
  const provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  return { provider, signer, address, chainId: network.chainId };
}

export function getWriteContract(signer) {
  const err = configError();
  if (err) throw new Error(err);
  return new ethers.Contract(CONTRACT_ADDRESS, abi, signer);
}

export async function ensureSepolia() {
  const eth = window.ethereum;
  if (!eth) throw new Error("No wallet found.");
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: SEPOLIA_HEX }] });
    return "ok";
  } catch (err) {
    if (err && err.code === 4902) {
      try {
        await eth.request({ method: "wallet_addEthereumChain", params: [SEPOLIA_PARAMS] });
        return "ok";
      } catch (addErr) {
        if (addErr && addErr.code === 4001) return "rejected";
        return "failed";
      }
    }
    if (err && err.code === 4001) return "rejected";
    throw err;
  }
}

/** Chunked queryFilter: <=2000-block windows, halve the window on backend errors. */
export async function queryChunked(contract, filter, fromBlock, toBlock, step = 2000) {
  const provider = contract.runner?.provider ?? null;
  let latest = Number(toBlock);
  if (toBlock === "latest" || toBlock === undefined) {
    if (!provider || typeof provider.getBlockNumber !== "function") {
      throw new Error("No provider for latest block.");
    }
    latest = Number(await provider.getBlockNumber());
  }
  const out = [];
  let s = Number(fromBlock);
  let w = Math.min(Number(step) || 2000, 2000);
  if (!Number.isFinite(s) || s < 0) s = 0;
  if (!Number.isFinite(latest) || latest < s) return out;
  if (latest - s > 2_000_000) {
    throw new Error("Deployment block missing or too old — set VITE_DEPLOYMENT_BLOCK to the deploy block.");
  }
  let iterations = 0;
  while (s <= latest) {
    iterations += 1;
    if (iterations > 2000) {
      throw new Error("Deployment block missing or too old — event scan exceeded 2,000 chunks.");
    }
    const e = Math.min(s + w - 1, latest);
    try {
      const logs = await contract.queryFilter(filter, s, e);
      out.push(...logs);
      s = e + 1;
    } catch (err) {
      if (w <= 125) throw err;
      w = Math.max(125, Math.floor(w / 2));
    }
  }
  return out;
}

/** Merge all five complaint-scoped events into one audit timeline, sorted by (blockNumber, logIndex). */
export async function buildTimeline(contract, provider, id, deployBlock) {
  if (!Number.isFinite(Number(deployBlock)) || Number(deployBlock) <= 0) {
    throw new Error("Deployment block missing or too old — set VITE_DEPLOYMENT_BLOCK to the deploy block.");
  }
  const latest = Number(await provider.getBlockNumber());
  const from = Number(deployBlock || 0);
  const [sub, upd, rem, asn, app] = await Promise.all([
    queryChunked(contract, contract.filters.ComplaintSubmitted(id), from, latest),
    queryChunked(contract, contract.filters.StatusUpdated(id), from, latest),
    queryChunked(contract, contract.filters.RemarkAdded(id), from, latest),
    queryChunked(contract, contract.filters.AssigneeSet(id), from, latest),
    queryChunked(contract, contract.filters.AppealRequested(id), from, latest),
  ]);
  const items = [];
  for (const l of sub) {
    if (l.removed) continue;
    items.push({
      kind: "submitted",
      label: "Complaint submitted",
      blockNumber: l.blockNumber,
      logIndex: l.index ?? l.logIndex ?? 0,
      txHash: l.transactionHash,
      actor: l.args?.reporter ?? l.args?.[1],
      category: l.args?.category ?? l.args?.[2],
      contentHash: l.args?.contentHash ?? l.args?.[3],
      createdAt: l.args?.createdAt ?? l.args?.[4],
      at: null,
    });
  }
  for (const l of upd) {
    if (l.removed) continue;
    items.push({
      kind: "status",
      label: "Status updated",
      blockNumber: l.blockNumber,
      logIndex: l.index ?? l.logIndex ?? 0,
      txHash: l.transactionHash,
      actor: l.args?.actor ?? l.args?.[3],
      oldStatus: Number(l.args?.oldStatus ?? l.args?.[1]),
      newStatus: Number(l.args?.newStatus ?? l.args?.[2]),
      updatedAt: l.args?.updatedAt ?? l.args?.[4],
      at: null,
    });
  }
  for (const l of rem) {
    if (l.removed) continue;
    items.push({
      kind: "remark",
      label: "Staff remark",
      blockNumber: l.blockNumber,
      logIndex: l.index ?? l.logIndex ?? 0,
      txHash: l.transactionHash,
      actor: l.args?.author ?? l.args?.[1],
      note: l.args?.note ?? l.args?.[3] ?? "",
      noteHash: l.args?.noteHash ?? l.args?.[2],
      at: null,
    });
  }
  for (const l of asn) {
    if (l.removed) continue;
    items.push({
      kind: "assignee",
      label: "Assignee set",
      blockNumber: l.blockNumber,
      logIndex: l.index ?? l.logIndex ?? 0,
      txHash: l.transactionHash,
      actor: l.args?.actor ?? l.args?.[2],
      assignee: l.args?.assignee ?? l.args?.[1],
      at: null,
    });
  }
  for (const l of app) {
    if (l.removed) continue;
    items.push({
      kind: "appeal",
      label: "Appeal requested",
      blockNumber: l.blockNumber,
      logIndex: l.index ?? l.logIndex ?? 0,
      txHash: l.transactionHash,
      actor: l.args?.reporter ?? l.args?.[1],
      requestedAt: l.args?.requestedAt ?? l.args?.[2],
      at: null,
    });
  }
  items.sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
  const uniq = [...new Set(items.map((i) => i.blockNumber))];
  const stamps = new Map();
  await Promise.all(
    uniq.map(async (b) => {
      try {
        const blk = await provider.getBlock(b);
        if (blk) stamps.set(b, new Date(Number(blk.timestamp) * 1000));
      } catch {
        /* keep null */
      }
    })
  );
  return items.map((i) => ({ ...i, at: stamps.get(i.blockNumber) ?? null }));
}

/** Struct order: id, reporter, contentHash, category, status, assignee, createdAt, updatedAt, appealRequested. */
export function normalizeComplaint(c) {
  if (!c) return null;
  const pick = (named, i) => (c[named] !== undefined ? c[named] : c[i]);
  const rawAppeal = pick("appealRequested", 8);
  return {
    id: Number(pick("id", 0)),
    reporter: String(pick("reporter", 1)),
    contentHash: String(pick("contentHash", 2)),
    category: Number(pick("category", 3)),
    status: Number(pick("status", 4)),
    assignee: String(pick("assignee", 5) ?? "0x0000000000000000000000000000000000000000"),
    createdAt: Number(pick("createdAt", 6)),
    updatedAt: Number(pick("updatedAt", 7)),
    appealRequested: rawAppeal === true || rawAppeal === 1 || rawAppeal === 1n || String(rawAppeal).toLowerCase() === "true",
  };
}

export function statusName(s) {
  return STATUS_NAMES[Number(s)] ?? "Unknown";
}
export function categoryName(c) {
  return CATEGORY_NAMES[Number(c)] ?? "Other";
}

/** Legal next actions from the contract state machine. Close uses closeComplaint, reopen uses reopenComplaint. */
export function legalNext(status) {
  if (status === 0) return [{ to: 1, via: "update", label: "Start review" }];
  if (status === 1) return [{ to: 2, via: "update", label: "Mark resolved" }];
  if (status === 2)
    return [
      { to: 1, via: "reopen", label: "Reopen" },
      { to: 3, via: "close", label: "Close complaint" },
    ];
  if (status === 3) return [{ to: 1, via: "reopen", label: "Reopen" }];
  return [];
}

export async function isStaffAccount(contract, account) {
  if (!account) return false;
  const role = await contract.STAFF_ROLE();
  return contract.hasRole(role, account);
}

export function shortAddr(a) {
  if (!a) return "";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}
export function shortHash(h) {
  if (!h) return "";
  return `${h.slice(0, 10)}…${h.slice(-6)}`;
}
export const etherscanTx = (h) => `https://sepolia.etherscan.io/tx/${h}`;
export const etherscanAddress = (a) => `https://sepolia.etherscan.io/address/${a}`;

export function formatTime(d) {
  if (!d) return "time unavailable";
  try {
    return new Date(d).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(d);
  }
}

export function isUserRejection(err) {
  const code = err?.code ?? err?.error?.code ?? err?.info?.error?.code;
  return code === 4001 || code === "ACTION_REJECTED";
}

export function parseTxError(err) {
  if (!err) return "Transaction failed.";
  if (isUserRejection(err)) {
    return "You rejected the request.";
  }
  const code = err.code ?? err?.error?.code;
  if (code === 4902) return "Switch to Sepolia to submit or update.";
  const reason = err.reason || err.shortMessage || err?.error?.message || err.message || "";
  if (/UnknownComplaint/i.test(reason)) return "No complaint found with that ID.";
  if (/AppealPending/i.test(reason)) return "Transaction failed. An appeal is already pending for this complaint — reopen it before closing.";
  if (/InvalidTransition/i.test(reason)) return "Transaction failed. That status change is not allowed from the current state.";
  if (/NotReporter/i.test(reason)) return "Transaction failed. Only the reporter can appeal this complaint.";
  if (/NoteTooLong/i.test(reason)) return "Transaction failed. The staff note is longer than 500 bytes.";
  if (/NoteHashMismatch/i.test(reason)) return "Transaction failed. The note hash does not match the note text.";
  if (/AccessControl/i.test(reason)) return "Only staff can change status.";
  if (/EmptyContentHash/i.test(reason)) return "Transaction failed. Description text is required.";
  if (typeof reason === "string" && reason.length > 0 && reason.length < 300) return `Transaction failed. ${reason}`;
  return "Transaction failed.";
}

export function extractSubmittedId(receipt, contract) {
  try {
    if (receipt && typeof receipt.getEvent === "function") {
      const ev = receipt.getEvent("ComplaintSubmitted");
      const v = ev?.args?.[0] ?? ev?.args?.id;
      if (v !== undefined && v !== null) return Number(v);
    }
  } catch {
    /* fall through */
  }
  try {
    for (const log of receipt?.logs ?? []) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed && parsed.name === "ComplaintSubmitted") {
          return Number(parsed.args?.[0] ?? parsed.args?.id);
        }
      } catch {
        /* not our log */
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}
