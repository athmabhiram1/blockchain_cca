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

/** Everything the UI says about "which network" derives from VITE_CHAIN_ID, never from hardcoded text. */
export const IS_SEPOLIA = CHAIN_ID === 11155111;
export const IS_LOCAL = CHAIN_ID === 31337;
export const NETWORK_NAME = IS_SEPOLIA ? "Sepolia" : IS_LOCAL ? "Local test chain" : `Chain ${CHAIN_ID}`;
export const NETWORK_LABEL = IS_SEPOLIA ? "Sepolia test network" : IS_LOCAL ? "Local test chain (31337)" : `Chain ${CHAIN_ID}`;
export const COIN_NAME = IS_SEPOLIA ? "Sepolia test ETH" : "test ETH";
export const NETWORK_PARAMS = IS_SEPOLIA
  ? SEPOLIA_PARAMS
  : {
      chainId: "0x" + CHAIN_ID.toString(16),
      chainName: NETWORK_NAME,
      nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: [RPC_URL || "http://127.0.0.1:8545"],
      blockExplorerUrls: [],
    };
export const FAUCET_LINKS = [
  { name: "Google Cloud faucet", url: "https://cloud.google.com/application/web3/faucet/ethereum/sepolia" },
  { name: "QuickNode faucet", url: "https://faucet.quicknode.com/ethereum/sepolia" },
];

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
  // On Sepolia a public RPC is safer than the wallet's provider, which may be on another chain.
  if (!IS_SEPOLIA && hasInjectedWallet()) {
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

export async function ensureNetwork() {
  const eth = window.ethereum;
  if (!eth) throw new Error("No wallet found.");
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: NETWORK_PARAMS.chainId }] });
    return "ok";
  } catch (err) {
    if (err && err.code === 4902) {
      try {
        await eth.request({ method: "wallet_addEthereumChain", params: [NETWORK_PARAMS] });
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
export const etherscanTx = (h) => (IS_SEPOLIA ? `https://sepolia.etherscan.io/tx/${h}` : null);
export const etherscanAddress = (a) => (IS_SEPOLIA ? `https://sepolia.etherscan.io/address/${a}` : null);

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
  if (err.userMessage) return err.userMessage;
  const code = err.code ?? err?.error?.code;
  if (/insufficient funds|exceeds the balance|insufficient balance/i.test(String(err.shortMessage || err.message || ""))) {
    return `Your wallet does not have enough ${COIN_NAME} to pay the network fee. Copy your address from the account menu and get free test coins from a faucet.`;
  }
  if (code === 4902) return `Switch to ${NETWORK_NAME} to submit or update.`;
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


/* ------------------------------------------------------------------ */
/* Plain-language labels (UI copy). Technical names stay in STATUS_NAMES. */
/* ------------------------------------------------------------------ */
export const STATUS_LABELS = ["Received", "Being looked at", "Answered", "Closed by office"];
export const STATUS_HELP = [
  "Staff have not started yet.",
  "A staff member is looking into it.",
  "Staff wrote a public answer. You can still ask for another look.",
  "Staff marked this answered case administratively complete. This does not mean the reporter agreed, and it is not the end of an appeal.",
];
export const CATEGORY_LABELS = ["Academics", "Hostel", "Facilities", "Fees and admin", "Other"];
export const CATEGORY_HELP = [
  "Grades, labs, timetable, syllabus access.",
  "Rooms, water, mess, hostel maintenance.",
  "Classrooms, library, Wi-Fi, electrical, sanitation.",
  "Fee receipts, scholarships, ID cards, certificates.",
  "Anything else on campus.",
];
export function statusLabel(s) {
  return STATUS_LABELS[Number(s)] ?? "Unknown";
}
export function categoryLabel(c) {
  return CATEGORY_LABELS[Number(c)] ?? "Other";
}

/** "4 days ago" style text. Accepts Date, ms number, or unix seconds. */
export function timeAgo(input) {
  if (!input) return "time unavailable";
  let ms;
  if (input instanceof Date) ms = input.getTime();
  else {
    const n = Number(input);
    ms = n < 1e12 ? n * 1000 : n;
  }
  if (!Number.isFinite(ms)) return "time unavailable";
  const sec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (sec < 45) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day} day${day === 1 ? "" : "s"} ago`;
  const mon = Math.round(day / 30);
  return `${mon} month${mon === 1 ? "" : "s"} ago`;
}

/** Whole hours since a unix-seconds timestamp. */
export function ageHours(unixSeconds) {
  const n = Number(unixSeconds);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(0, Math.floor((Date.now() / 1000 - n) / 3600));
}
export function ageLabel(unixSeconds) {
  const h = ageHours(unixSeconds);
  if (h < 48) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
export const AGING_HOURS = 48;

/**
 * Freshness retry (ported from scripts/smoke-local.mjs). eth_getLogs can lag the chain head by a
 * couple of blocks, so after a write we re-fetch until `isFresh(items)` is true or we run out of tries.
 * Resolves with the last fetched timeline either way; `fresh` tells the caller whether the expected event appeared.
 */
export async function buildTimelineUntil(contract, provider, id, deployBlock, isFresh, opts = {}) {
  const tries = opts.tries ?? 8;
  const delayMs = opts.delayMs ?? 1500;
  let items = [];
  for (let i = 0; i < tries; i += 1) {
    items = await buildTimeline(contract, provider, id, deployBlock);
    if (!isFresh || isFresh(items)) return { items, fresh: true };
    if (opts.onRetry) opts.onRetry(i + 1);
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return { items, fresh: false };
}

/** O(n) getComplaint scan, fine at demo scale. Returns normalized complaints, newest first. */
export async function loadAllComplaints(contract, max = 500) {
  const total = Number(await contract.totalComplaints());
  const ids = [];
  for (let i = total; i >= 1 && ids.length < max; i -= 1) ids.push(i);
  const rows = await Promise.all(ids.map((id) => contract.getComplaint(id).then(normalizeComplaint).catch(() => null)));
  return { total, items: rows.filter(Boolean) };
}

/** Counts for the Home page. Never throws: returns null when the registry is not readable. */
export async function loadRegistryStats() {
  try {
    if (configError()) return null;
    const contract = getReadContract();
    const { total, items } = await loadAllComplaints(contract);
    const count = (s) => items.filter((c) => c.status === s).length;
    return {
      total,
      received: count(0),
      lookingAt: count(1),
      answered: count(2),
      closed: count(3),
    };
  } catch {
    return null;
  }
}

export async function hasRoleFor(contract, roleName, account) {
  if (!account) return false;
  try {
    const role = roleName === "admin" ? DEFAULT_ADMIN_ROLE : await contract.STAFF_ROLE();
    return await contract.hasRole(role, account);
  } catch {
    return false;
  }
}

