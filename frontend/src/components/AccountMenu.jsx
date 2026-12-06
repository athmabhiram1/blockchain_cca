import { useEffect, useRef, useState } from "react";
import { COIN_NAME, NETWORK_LABEL, etherscanAddress, shortAddr } from "../lib/contract.js";
import { ethers } from "ethers";
import Icon from "../lib/Icon.jsx";
import { CopyButton } from "../lib/ui.jsx";
import { useToast } from "../lib/toast.jsx";
import { useWallet } from "../lib/wallet.jsx";
import { GoogleButton } from "./SignInPanel.jsx";

function formatBalance(b) {
  if (b === null || b === undefined) return "checking…";
  const n = Number(ethers.formatEther(b));
  return `${n.toFixed(n < 1 ? 4 : 2)} ETH`;
}

export default function AccountMenu() {
  const w = useWallet();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!w.kind) {
    return (
      <div className="account">
        {w.googleAvailable ? (
          <GoogleButton size="sm" />
        ) : (
          <button type="button" className="btn btn-sm" onClick={w.connectWallet}>
            <Icon name="wallet" size={18} />
            Connect wallet
          </button>
        )}
      </div>
    );
  }

  const roleBadge = w.isAdmin ? (
    <span className="badge badge-admin">Admin</span>
  ) : w.isStaff ? (
    <span className="badge badge-staff">Staff</span>
  ) : (
    <span className="badge">Student</span>
  );
  const link = w.account ? etherscanAddress(w.account) : null;

  return (
    <div className="account" ref={box}>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Account menu"
      >
        <Icon name="user" size={18} />
        <span className="mono">{w.account ? shortAddr(w.account) : "Creating wallet…"}</span>
        {w.account ? roleBadge : null}
      </button>
      {open ? (
        <div className="menu" role="menu">
          <div className="stack" style={{ gap: 4 }}>
            <span className="small muted">{w.kind === "google" ? "Signed in with Google" : "Browser wallet"}</span>
            {w.account ? (
              <span className="addr">
                <code className="mono break">{w.account}</code>
              </span>
            ) : (
              <span>Creating your wallet…</span>
            )}
          </div>
          <div className="row">
            {w.account ? <CopyButton value={w.account} label="wallet address" onToast={toast} text="Copy address" /> : null}
            {link ? (
              <a className="btn btn-quiet btn-sm" href={link} target="_blank" rel="noreferrer">
                <Icon name="link" size={16} />
                View on explorer
              </a>
            ) : null}
          </div>
          <dl className="dl" style={{ margin: 0 }}>
            <dt>Role</dt>
            <dd>{roleBadge}</dd>
            <dt>Network</dt>
            <dd>{NETWORK_LABEL}</dd>
            <dt>Balance</dt>
            <dd>{formatBalance(w.balance)}</dd>
          </dl>
          {w.lowBalance ? (
            <p className="hint">
              Low on {COIN_NAME}. Copy your address and use a faucet, then{" "}
              <button type="button" className="btn btn-quiet btn-sm" onClick={w.refreshBalance}>
                refresh
              </button>
              .
            </p>
          ) : null}
          {w.kind === "wallet" ? <p className="hint">Signed in with a browser wallet. Google sign-in takes priority if you also use it.</p> : null}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setOpen(false);
              w.signOut();
            }}
          >
            <Icon name="logout" size={18} />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
