/**
 * Pure write-path selector: Privy embedded wallet first, MetaMask second.
 * No React, no side effects — safe to unit-test in plain Node.
 *
 * @param {object} args
 * @param {boolean} [args.privyReady] - Privy SDK ready flag (explicit `false` blocks the privy path)
 * @param {boolean} args.privyAuthenticated - Privy `authenticated` flag
 * @param {object|null} [args.activeWallet] - embedded wallet object (from `useWallets()`, filtered by walletClientType)
 * @param {string|null} [args.injectedAccount] - connected MetaMask account, if any
 * @returns {{ kind: "privy" | "metamask" | "none" }}
 */
export function pickWritePath({ privyReady, privyAuthenticated, activeWallet, injectedAccount }) {
  // `privyReady !== false` so callers that omit `ready` still follow the
  // documented rule: authenticated + embedded wallet present => privy.
  if (privyReady !== false && privyAuthenticated && activeWallet) {
    return { kind: "privy" };
  }
  if (injectedAccount) {
    return { kind: "metamask" };
  }
  return { kind: "none" };
}
