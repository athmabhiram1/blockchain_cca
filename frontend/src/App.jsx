import { useCallback, useEffect, useRef, useState } from "react";
import SubmitView from "./views/SubmitView.jsx";
import TrackView from "./views/TrackView.jsx";
import StaffView from "./views/StaffView.jsx";
import AdminView from "./views/AdminView.jsx";
import {
  CHAIN_ID,
  CONTRACT_ADDRESS,
  SEPOLIA_HEX,
  configError,
  ensureSepolia,
  getSignerInfo,
  hasInjectedWallet,
  shortAddr,
} from "./lib/contract.js";
import { loadLastId } from "./lib/demoStorage.js";
import WalletPanel from "./components/WalletPanel.jsx";
import { setPrivyWallet } from "./lib/activeSigner.js";

let toastId = 0;

function initialView() {
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get("id")) return "track";
  } catch {
    /* ignore */
  }
  return "submit";
}

export default function App() {
  const [view, setView] = useState(initialView);
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [toasts, setToasts] = useState([]);
  // Privy embedded-wallet address reported up by WalletPanel (null unless a
  // social login is active). Always null when Privy is unconfigured.
  const [privyAccount, setPrivyAccount] = useState(null);
  const [privyWallet, setPrivyWallet] = useState(null);
  const timers = useRef([]);

  const pushToast = useCallback((message, kind = "status") => {
    const id = ++toastId;
    setToasts((t) => [...t.slice(-3), { id, message, kind }]);
    const timer = setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 7000);
    timers.current.push(timer);
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const refreshWallet = useCallback(async () => {
    if (!hasInjectedWallet()) {
      setAccount(null);
      setChainId(null);
      return;
    }
    try {
      const eth = window.ethereum;
      const accounts = await eth.request({ method: "eth_accounts" });
      setAccount(accounts?.[0] ?? null);
      const hex = await eth.request({ method: "eth_chainId" });
      setChainId(BigInt(parseInt(hex, 16)));
    } catch {
      /* keep previous */
    }
  }, []);

  useEffect(() => {
    refreshWallet();
    const eth = window.ethereum;
    if (!eth?.on) return undefined;
    const onChain = () => {
      window.location.reload();
    };
    const onAccts = (accts) => {
      setAccount(accts?.[0] ?? null);
    };
    eth.on("chainChanged", onChain);
    eth.on("accountsChanged", onAccts);
    return () => {
      eth.removeListener?.("chainChanged", onChain);
      eth.removeListener?.("accountsChanged", onAccts);
    };
  }, [refreshWallet]);

  async function connect() {
    if (connecting) return;
    setConnecting(true);
    try {
      const { address, chainId: netId } = await getSignerInfo();
      setAccount(address);
      setChainId(netId);
      pushToast(`Connected as ${shortAddr(address)}.`, "status");
    } catch (err) {
      pushToast(err?.message || "No wallet detected — you can still track a complaint by ID.", "alert");
    } finally {
      setConnecting(false);
    }
  }

  const wrongNetwork = chainId !== null && chainId !== BigInt(CHAIN_ID);
  const cfgErr = configError();
  // Active account: MetaMask first (existing behavior), Privy embedded wallet
  // second. When Privy is unconfigured privyAccount is always null, so this is
  // exactly `account`. chainId/wrongNetwork stay MetaMask-only.
  const activeAccount = account ?? privyAccount;
  const privyActive = !account && !!privyAccount;
  // Signer precedence mirrors the account precedence above: MetaMask wins
  // whenever connected, otherwise the Privy embedded wallet signs. No wallet
  // → default (MetaMask) path, which raises the usual "no wallet" error.
  useEffect(() => {
    setPrivyWallet(!account && privyWallet ? privyWallet : null);
  }, [account, privyWallet]);

  async function switchNet() {
    // MetaMask branch ONLY: ensureSepolia() drives window.ethereum and must
    // never be called on a Privy embedded-wallet provider (research §8.4).
    const r = await ensureSepolia().catch(() => "failed");
    if (r === "rejected") pushToast("You rejected the request.", "alert");
    else if (r === "failed") pushToast("Transaction failed. Could not switch networks.", "alert");
  }

  return (
    <div className="app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <div className="brand">
            <span className="crest" aria-hidden="true">
              BMS
            </span>
            <div>
              <p className="brand-name">BMS Samadhan</p>
              <p className="brand-sub">College complaint management · seminar demo</p>
            </div>
          </div>
          <div className="identity">
            <span className="net-pill">Sepolia testnet</span>
            {account ? (
              <span className="mono acct" title={account}>
                {shortAddr(account)}
              </span>
            ) : (
              <span className="muted small">Read-only — no wallet</span>
            )}
            {account ? (
              <button type="button" className="btn secondary sm" onClick={refreshWallet}>
                Refresh
              </button>
            ) : (
              <button type="button" className="btn secondary sm" onClick={connect} disabled={connecting}>
                {connecting ? "Connecting…" : "Connect wallet"}
              </button>
            )}
            <WalletPanel
              onEmbeddedAccount={(addr, wallet) => {
                setPrivyAccount(addr);
                setPrivyWallet(wallet || null);
              }}
              onToast={pushToast}
            />
          </div>
        </div>
      </header>

      <div className="wrap">
        <p className="banner demo" role="note">
          <strong>Demo only — Sepolia testnet, no official standing.</strong> Use fictional complaints. Do not enter
          real names, IDs, or accusations. This is not an official institutional grievance portal.
        </p>
      </div>

      {privyActive && (
        <div className="wrap">
          <p className="banner privacy" role="note">
            <strong>Social-login wallet {shortAddr(privyAccount)} is active.</strong> Fund this address with
            Sepolia ETH before submitting — see docs/runbooks/social-login.md §4.
          </p>
        </div>
      )}

      {wrongNetwork && (
        <div className="wrap">
          <p className="banner error" role="alert">
            You&apos;re on chain {chainId?.toString()} — this demo runs on Sepolia. Switch to Sepolia to submit or
            update.{" "}
            <button type="button" className="btn secondary sm" onClick={switchNet}>
              Switch to Sepolia
            </button>
          </p>
        </div>
      )}

      <nav className="wrap tabs" aria-label="Primary">
        {[
          ["submit", "File a complaint"],
          ["track", "Track"],
          ["staff", "Staff"],
          ["admin", "Admin"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={view === k ? "tab on" : "tab"}
            aria-current={view === k ? "page" : undefined}
            onClick={() => setView(k)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main id="main" className="wrap">
        {cfgErr ? (
          <section className="card setup" aria-label="Setup required">
            <h1 className="page-title">Setup required</h1>
            <p role="alert">
              Contract address is not configured. Set <code className="mono">VITE_CONTRACT_ADDRESS</code> (plus{" "}
              <code className="mono">VITE_CHAIN_ID=11155111</code> and{" "}
              <code className="mono">VITE_DEPLOYMENT_BLOCK</code>) and rebuild. Reads are disabled until it is set.
            </p>
            <ol className="muted small">
              <li>
                Copy <code className="mono">frontend/.env.example</code> to <code className="mono">frontend/.env</code>.
              </li>
              <li>Fill in the deployed contract address and deployment block.</li>
              <li>
                Run <code className="mono">npm install</code> then <code className="mono">npm run build</code>.
              </li>
            </ol>
          </section>
        ) : (
          <>
            {view === "submit" && (
              <SubmitView
                account={activeAccount}
                chainId={chainId}
                onToast={pushToast}
                onFiled={(id) => {
                  try {
                    const url = new URL(window.location.href);
                    url.searchParams.set("id", String(id));
                    window.history.replaceState(null, "", url.toString());
                  } catch {
                    /* ignore */
                  }
                }}
              />
            )}
            {view === "track" && (
              <TrackView
                initialId={(() => {
                  try {
                    const q = new URLSearchParams(window.location.search).get("id");
                    if (q) return q;
                  } catch {
                    /* ignore */
                  }
                  return loadLastId();
                })()}
                account={activeAccount}
                chainId={chainId}
                onToast={pushToast}
              />
            )}
            {view === "staff" && <StaffView account={activeAccount} chainId={chainId} onToast={pushToast} />}
            {view === "admin" && <AdminView account={activeAccount} onToast={pushToast} />}
          </>
        )}
      </main>

      <footer className="footer">
        <div className="wrap">
          <p>
            Demo only. Use fictional complaints. Records are public and pseudonymous; do not enter real names, IDs,
            or accusations. This is not an official institutional grievance portal.
          </p>
          <p className="muted small">
            Only a fingerprint (hash) + category + status go on-chain; text stays in this browser. Contract{" "}
            <span className="mono">{CONTRACT_ADDRESS ? shortAddr(CONTRACT_ADDRESS) : "not configured"}</span> ·
            Sepolia {SEPOLIA_HEX} ·{" "}
            <span className="mono">VITE_CHAIN_ID={CHAIN_ID}</span>
          </p>
        </div>
      </footer>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <p key={t.id} role={t.kind === "alert" ? "alert" : "status"} className={`toast ${t.kind}`}>
            {t.message}
            <button
              type="button"
              className="toast-x"
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </p>
        ))}
      </div>
    </div>
  );
}
