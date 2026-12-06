import { getSignerInfo } from "./contract.js";
import { getPrivyEthersSigner } from "./privySigner.js";

/**
 * Active-signer seam: views call getActiveSignerInfo() instead of
 * getSignerInfo() directly. Defaults to MetaMask; App.jsx installs the Privy
 * embedded-wallet signer when (and only when) it is the active account.
 * Keeps contract.js dependency one-directional (this module depends on it,
 * never the reverse).
 */
let privyProviderFn = null;

export function setPrivyWallet(wallet) {
  privyProviderFn = wallet ? () => getPrivyEthersSigner(wallet) : null;
}

export function getActiveSignerInfo() {
  if (privyProviderFn) return privyProviderFn();
  return getSignerInfo();
}

export function isPrivyConfigured() {
  try {
    return (((import.meta || {}).env && import.meta.env.VITE_PRIVY_APP_ID) || "").trim().length > 0;
  } catch {
    return false;
  }
}
