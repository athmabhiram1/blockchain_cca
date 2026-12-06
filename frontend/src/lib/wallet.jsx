import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePrivy, useWallets, useLoginWithOAuth } from "@privy-io/react-auth";
import { ethers } from "ethers";
import {
  CHAIN_ID,
  NETWORK_NAME,
  configError,
  ensureNetwork,
  getReadContract,
  getReadProvider,
  getSignerInfo as getInjectedSignerInfo,
  hasInjectedWallet,
  hasRoleFor,
  shortAddr,
} from "./contract.js";
import { getPrivyEthersSigner } from "./privySigner.js";
import { useToast } from "./toast.jsx";

/**
 * One place that knows "who is signed in and how they sign".
 *  - Primary: Google sign-in through Privy (embedded wallet, no extension needed).
 *  - Advanced: a browser wallet such as MetaMask (kept for staff/admin and local development).
 * Precedence when both exist: Google wins. Views only ever call getSignerInfo().
 */

export const PRIVY_ENABLED = ((import.meta.env && import.meta.env.VITE_PRIVY_APP_ID) || "").trim().length > 0;
const LOW_BALANCE = ethers.parseEther("0.003");
const DISMISS_KEY = "bms-samadhan:wallet-dismissed";

const WalletContext = createContext(null);

function userError(message) {
  const e = new Error(message);
  e.userMessage = message;
  return e;
}

/** Renders nothing. Lives inside PrivyProvider and mirrors Privy state up through refs + one state object. */
function PrivyBridge({ onState, actionsRef }) {
  const { ready, authenticated, logout, login } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { initOAuth } = useLoginWithOAuth();
  const embedded = (wallets || []).find((w) => w && w.walletClientType === "privy") || null;
  const address = embedded?.address || null;
  actionsRef.current = { logout, login, initOAuth, wallet: embedded };
  useEffect(() => {
    onState({ ready: ready === true && walletsReady === true, authenticated: authenticated === true, address });
  }, [ready, walletsReady, authenticated, address, onState]);
  return null;
}

export function WalletProvider({ children }) {
  const pushToast = useToast();
  const actions = useRef({ logout: null, login: null, initOAuth: null, wallet: null });

  const [privy, setPrivy] = useState({ ready: !PRIVY_ENABLED, authenticated: false, address: null });
  const [injected, setInjected] = useState({ account: null, chainId: null });
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [roles, setRoles] = useState({ staff: false, admin: false, loading: false });
  const [balance, setBalance] = useState(null);
  const [signingIn, setSigningIn] = useState(false);

  /* ----- injected wallet (advanced path) ----- */
  const refreshInjected = useCallback(async () => {
    if (!hasInjectedWallet()) {
      setInjected({ account: null, chainId: null });
      return;
    }
    try {
      const eth = window.ethereum;
      const accounts = await eth.request({ method: "eth_accounts" });
      const hex = await eth.request({ method: "eth_chainId" });
      setInjected({ account: accounts?.[0] ?? null, chainId: BigInt(parseInt(hex, 16)) });
    } catch {
      /* keep previous */
    }
  }, []);

  useEffect(() => {
    refreshInjected();
    const eth = typeof window !== "undefined" ? window.ethereum : null;
    if (!eth?.on) return undefined;
    const onChain = () => window.location.reload();
    const onAccts = (accts) => setInjected((s) => ({ ...s, account: accts?.[0] ?? null }));
    eth.on("chainChanged", onChain);
    eth.on("accountsChanged", onAccts);
    return () => {
      eth.removeListener?.("chainChanged", onChain);
      eth.removeListener?.("accountsChanged", onAccts);
    };
  }, [refreshInjected]);

  /* ----- who is active ----- */
  const googleActive = PRIVY_ENABLED && privy.authenticated;
  const walletActive = !googleActive && !dismissed && !!injected.account;
  const kind = googleActive ? "google" : walletActive ? "wallet" : null;
  const account = googleActive ? privy.address : walletActive ? injected.account : null;
  const creatingWallet = googleActive && !privy.address;
  const wrongNetwork = kind === "wallet" && injected.chainId !== null && injected.chainId !== BigInt(CHAIN_ID);

  /* ----- roles ----- */
  const refreshRoles = useCallback(async () => {
    if (!account || configError()) {
      setRoles({ staff: false, admin: false, loading: false });
      return;
    }
    setRoles((r) => ({ ...r, loading: true }));
    try {
      const contract = getReadContract();
      const [staff, admin] = await Promise.all([hasRoleFor(contract, "staff", account), hasRoleFor(contract, "admin", account)]);
      setRoles({ staff, admin, loading: false });
    } catch {
      setRoles({ staff: false, admin: false, loading: false });
    }
  }, [account]);
  useEffect(() => {
    refreshRoles();
  }, [refreshRoles]);

  /* ----- balance (network fee readiness) ----- */
  const refreshBalance = useCallback(async () => {
    if (!account) {
      setBalance(null);
      return;
    }
    try {
      setBalance(await getReadProvider().getBalance(account));
    } catch {
      /* keep previous */
    }
  }, [account]);
  useEffect(() => {
    refreshBalance();
    if (!account) return undefined;
    const t = setInterval(refreshBalance, 20000);
    return () => clearInterval(t);
  }, [account, refreshBalance]);

  /* ----- actions ----- */
  const signInWithGoogle = useCallback(async () => {
    if (!PRIVY_ENABLED) {
      pushToast("Google sign-in is not set up for this deployment yet.", "alert");
      return;
    }
    if (signingIn) return;
    setSigningIn(true);
    try {
      const a = actions.current;
      if (a.initOAuth) await a.initOAuth({ provider: "google" });
      else if (a.login) await a.login();
    } catch (err) {
      const msg = String(err?.message || "");
      if (/already logged in/i.test(msg)) return;
      pushToast("Google sign-in did not finish. Please try again.", "alert");
    } finally {
      setSigningIn(false);
    }
  }, [pushToast, signingIn]);

  const connectWallet = useCallback(async () => {
    if (!hasInjectedWallet()) {
      pushToast("No browser wallet found. Use Google sign-in instead.", "alert");
      return;
    }
    try {
      const { address, chainId } = await getInjectedSignerInfo();
      try {
        sessionStorage.removeItem(DISMISS_KEY);
      } catch {
        /* ignore */
      }
      setDismissed(false);
      setInjected({ account: address, chainId });
      pushToast(`Wallet connected: ${shortAddr(address)}.`, "status");
    } catch (err) {
      pushToast(err?.code === 4001 ? "You rejected the request." : err?.message || "Could not connect the wallet.", "alert");
    }
  }, [pushToast]);

  const signOut = useCallback(async () => {
    try {
      if (googleActive) await actions.current.logout?.();
      else {
        try {
          sessionStorage.setItem(DISMISS_KEY, "1");
        } catch {
          /* ignore */
        }
        setDismissed(true);
      }
      setRoles({ staff: false, admin: false, loading: false });
      pushToast("Signed out.", "status");
    } catch {
      pushToast("Sign out failed. Please try again.", "alert");
    }
  }, [googleActive, pushToast]);

  const switchNetwork = useCallback(async () => {
    const r = await ensureNetwork().catch(() => "failed");
    if (r === "rejected") pushToast("You rejected the request.", "alert");
    else if (r === "failed") pushToast(`Could not switch to ${NETWORK_NAME}.`, "alert");
    return r;
  }, [pushToast]);

  /** The only way views obtain a signer. Throws errors carrying a plain-language `userMessage`. */
  const getSignerInfo = useCallback(async () => {
    if (!kind) {
      throw userError(PRIVY_ENABLED ? "Sign in with Google first. You need to be signed in to do this." : "Connect a wallet first. You need one to do this.");
    }
    if (kind === "google") {
      if (!actions.current.wallet) throw userError("Your wallet is still being created. Wait a few seconds and try again.");
      const info = await getPrivyEthersSigner(actions.current.wallet);
      if (info.chainId !== BigInt(CHAIN_ID)) throw userError(`Your wallet is on the wrong network. It must be on ${NETWORK_NAME}.`);
      return info;
    }
    let info = await getInjectedSignerInfo();
    if (info.chainId !== BigInt(CHAIN_ID)) {
      const r = await ensureNetwork().catch(() => "failed");
      if (r !== "ok") throw userError(`Switch your wallet to ${NETWORK_NAME} to continue.`);
      info = await getInjectedSignerInfo();
    }
    return info;
  }, [kind]);

  const value = useMemo(
    () => ({
      kind,
      account,
      creatingWallet,
      chainId: injected.chainId,
      wrongNetwork,
      isStaff: roles.staff,
      isAdmin: roles.admin,
      rolesLoading: roles.loading,
      balance,
      lowBalance: kind === "google" && balance !== null && balance < LOW_BALANCE,
      googleAvailable: PRIVY_ENABLED,
      googleReady: privy.ready,
      hasBrowserWallet: hasInjectedWallet(),
      signingIn,
      signInWithGoogle,
      connectWallet,
      signOut,
      switchNetwork,
      getSignerInfo,
      refreshBalance,
      refreshRoles,
    }),
    [kind, account, creatingWallet, injected.chainId, wrongNetwork, roles, balance, privy.ready, signingIn, signInWithGoogle, connectWallet, signOut, switchNetwork, getSignerInfo, refreshBalance, refreshRoles]
  );

  return (
    <WalletContext.Provider value={value}>
      {PRIVY_ENABLED ? <PrivyBridge onState={setPrivy} actionsRef={actions} /> : null}
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>.");
  return ctx;
}
