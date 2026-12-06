import { ethers } from "ethers";

const PREFIX = "bms-samadhan:";
const LAST_ID_KEY = "bms-samadhan:last-id";

export function storageKey(chainId, address, id) {
  return `${PREFIX}${chainId}:${String(address || "unknown").toLowerCase()}:${id}`;
}

/** Save filing text. Never throws: storage failure must not hide a confirmed result. */
export function saveComplaintText(chainId, address, id, text) {
  const payload = JSON.stringify({ text, savedAt: new Date().toISOString() });
  try {
    localStorage.setItem(storageKey(chainId, address, id), payload);
    return { ok: true, where: "this browser" };
  } catch {
    return { ok: false, where: "unavailable" };
  }
}

export function saveLastId(id) {
  try {
    localStorage.setItem(LAST_ID_KEY, String(id));
  } catch {
    /* ignore */
  }
}

export function loadLastId() {
  try {
    const v = localStorage.getItem(LAST_ID_KEY);
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 ? String(n) : null;
  } catch {
    return null;
  }
}

/** Find filing text for an id across reporter addresses on this browser. */
export function findLocalText(chainId, id) {
  try {
    const suffix = `:${id}`;
    const matches = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX) && k !== LAST_ID_KEY && k.endsWith(suffix)) {
        try {
          const v = JSON.parse(localStorage.getItem(k));
          if (v && typeof v.text === "string") matches.push({ key: k, text: v.text });
        } catch {
          /* skip corrupt entry */
        }
      }
    }
    if (matches.length === 0) return null;
    const preferred = matches.find((m) => m.key.startsWith(`${PREFIX}${chainId}:`));
    return preferred ?? matches[0];
  } catch {
    return null;
  }
}

export function verifyText(text, contentHash) {
  try {
    return ethers.keccak256(ethers.toUtf8Bytes(text)).toLowerCase() === String(contentHash).toLowerCase();
  } catch {
    return false;
  }
}

export function hashText(text) {
  return ethers.keccak256(ethers.toUtf8Bytes(text));
}
