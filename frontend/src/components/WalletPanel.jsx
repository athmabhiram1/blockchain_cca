import { useEffect } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { shortAddr } from "../lib/contract.js";
import { CopyButton } from "../lib/ui.jsx";

// The Privy App ID is public by design (it ships in the client bundle).
// Empty/missing → MetaMask-only mode: this panel renders nothing.
const PRIVY_APP_ID = ((import.meta.env && import.meta.env.VITE_PRIVY_APP_ID) || "").trim();

/**
 * Social-login identity (Privy email/Google → embedded wallet).
 * Mounted in the App identity bar next to the MetaMask connect button.
 * Safe when Privy is unconfigured or PrivyProvider is absent: renders null
 * and never throws, so the MetaMask flow is untouched.
 */
/**
 * Social-login identity (Privy email/Google → embedded wallet).
 * Mounted in the App identity bar next to the MetaMask connect button.
 *
 * Outer/inner split: the outer component checks configuration WITHOUT
 * calling any Privy hooks, so MetaMask-only mode (no App ID) renders null
 * with zero console noise. The inner component assumes Privy is configured;
 * if the provider is still absent (misconfiguration) the hooks warn but the
 * try/catch guards keep App alive.
 */
export default function WalletPanel({ onEmbeddedAccount, onToast }) {
  if (PRIVY_APP_ID.length === 0) return null; // MetaMask-only mode.
  return <WalletPanelInner onEmbeddedAccount={onEmbeddedAccount} onToast={onToast} />;
}

function WalletPanelInner({ onEmbeddedAccount, onToast }) {
  // Optional-provider guards: without a PrivyProvider ancestor these hooks
  // throw — catch and fall back to MetaMask-only mode instead of crashing App.
  let privy = null;
  try {
    privy = usePrivy();
  } catch {
    privy = null;
  }
  let walletState = null;
  try {
    walletState = useWallets();
  } catch {
    walletState = null;
  }

  const configured = privy !== null;
  // Gate everything on `ready`: the embedded wallet exists only after the
  // first login settles — never read the address in the login callback.
  const ready = configured && privy.ready === true && walletState !== null && walletState.ready === true;
  const authenticated = ready && privy.authenticated === true;
  const wallets = ready && Array.isArray(walletState.wallets) ? walletState.wallets : [];
  const embedded = wallets.find((w) => w && w.walletClientType === "privy") || null;
  const embeddedAddress = embedded && embedded.address ? embedded.address : null;

  // Report the embedded address AND wallet object up so App can treat it as
  // the active account (address display + faucet hint) and install its
  // signer. Nulls whenever unavailable.
  useEffect(() => {
    if (typeof onEmbeddedAccount === "function") {
      onEmbeddedAccount(configured && authenticated ? embeddedAddress : null, configured && authenticated ? embedded : null);
    }
  }, [onEmbeddedAccount, configured, authenticated, embeddedAddress, embedded]);

  if (!ready) return null;
  if (!authenticated) {
    return (
      <button type="button" className="btn secondary sm" onClick={() => privy.login?.()}>
        Continue with Email / Google
      </button>
    );
  }
  if (!embeddedAddress) {
    return <span className="muted small">Creating wallet…</span>;
  }

  async function logout() {
    try {
      await privy.logout();
      if (typeof onEmbeddedAccount === "function") onEmbeddedAccount(null, null);
    } catch {
      if (typeof onToast === "function") onToast("Log out failed. Try again.", "alert");
    }
  }

  return (
    <>
      <span className="mono acct" title={embeddedAddress}>
        {shortAddr(embeddedAddress)}
      </span>
      <CopyButton value={embeddedAddress} label="embedded wallet address" onToast={onToast} />
      <button type="button" className="btn secondary sm" onClick={logout}>
        Log out
      </button>
    </>
  );
}
