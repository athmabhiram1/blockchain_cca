import { useState } from "react";
import {
  CONTRACT_ADDRESS,
  DEPLOY_BLOCK,
  IS_LOCAL,
  NETWORK_LABEL,
  NETWORK_NAME,
  etherscanAddress,
  shortAddr,
} from "../lib/contract.js";
import Icon from "../lib/Icon.jsx";
import { Link } from "../lib/router.jsx";
import { CopyButton } from "../lib/ui.jsx";
import { useToast } from "../lib/toast.jsx";
import { useWallet } from "../lib/wallet.jsx";
import AccountMenu from "./AccountMenu.jsx";

export const DEMO_NOTICE =
  "Demo only. Use fictional complaints. Records are public and pseudonymous; do not enter real names, IDs, or accusations. This is not an official institutional grievance portal.";

/** Role-aware navigation: Staff and Admin appear only for wallets that hold those roles. */
function useNavItems() {
  const w = useWallet();
  const items = [
    { to: "/report", label: "Report a problem", short: "Report", icon: "edit" },
    { to: "/check", label: "Check a complaint", short: "Check", icon: "search" },
    { to: "/how-it-works", label: "How it works", short: "Help", icon: "help" },
  ];
  if (w.isStaff) items.push({ to: "/staff", label: "Staff", short: "Staff", icon: "staff", staff: true });
  if (w.isAdmin) items.push({ to: "/admin", label: "Admin", short: "Admin", icon: "admin", staff: true });
  return items;
}

export function Header({ path }) {
  const items = useNavItems();
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <Link to="/" className="brand" aria-label="BMS Samadhan, home">
          <span className="brand-name">BMS Samadhan</span>
          <span className="brand-rule" aria-hidden="true" />
        </Link>
        <nav className="nav" aria-label="Primary">
          {items.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              className={`${path === i.to ? "is-active" : ""}${i.staff ? " nav-staff" : ""}`}
              aria-current={path === i.to ? "page" : undefined}
            >
              {i.label}
            </Link>
          ))}
        </nav>
        <AccountMenu />
      </div>
    </header>
  );
}

export function DemoBar() {
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem("bms-samadhan:demo-bar") !== "closed";
    } catch {
      return true;
    }
  });
  function set(v) {
    setOpen(v);
    try {
      sessionStorage.setItem("bms-samadhan:demo-bar", v ? "open" : "closed");
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="demo-bar" role="region" aria-label="Demo notice">
      <div className="container demo-bar-inner">
        {open ? (
          <>
            <p>
              <Icon name="info" size={20} />
              <span>{DEMO_NOTICE}</span>
            </p>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(false)}>
              Hide
            </button>
          </>
        ) : (
          <>
            <span className="small muted">Demo only. Not an official portal.</span>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(true)}>
              Show demo notice
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Wrong-network banner for browser wallets. Google wallets are created on the right network. */
export function NetworkBanner() {
  const w = useWallet();
  if (!w.wrongNetwork) return null;
  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <div className="notice notice-warn" role="alert">
        <Icon name="warning" size={20} />
        <div className="notice-body">
          <strong>Wrong network</strong>
          <span>Your wallet is on a different network. This demo runs on {NETWORK_NAME}.</span>
          <div className="row">
            <button type="button" className="btn btn-sm btn-navy" onClick={w.switchNetwork}>
              Switch to {NETWORK_NAME}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Footer() {
  const toast = useToast();
  const w = useWallet();
  const link = CONTRACT_ADDRESS ? etherscanAddress(CONTRACT_ADDRESS) : null;
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="stack" style={{ gap: 6 }}>
          <strong className="h4">Case Study 9, blockchain seminar project</strong>
          <span className="small muted">
            Test network: {NETWORK_LABEL}
            {IS_LOCAL ? " (local development)" : ""}
          </span>
          <details className="tech">
            <summary>Technical details</summary>
            <div className="tech-box">
              <span>Contract: {CONTRACT_ADDRESS ? shortAddr(CONTRACT_ADDRESS) : "not configured"}</span>
              <span>Deployed at block: {DEPLOY_BLOCK || "not configured"}</span>
              {CONTRACT_ADDRESS ? <CopyButton value={CONTRACT_ADDRESS} label="contract address" onToast={toast} /> : null}
              {link ? (
                <a href={link} target="_blank" rel="noreferrer">
                  View contract on explorer
                </a>
              ) : null}
            </div>
          </details>
        </div>
        <div className="stack" style={{ gap: 4, alignItems: "flex-start" }}>
          <Link to="/how-it-works" className="small">
            How this works
          </Link>
          <Link to="/staff" className="small">
            Staff &amp; admin sign-in
          </Link>
          {!w.kind ? (
            <button type="button" className="btn btn-quiet btn-sm" style={{ padding: "0", minHeight: 32 }} onClick={w.connectWallet}>
              Advanced: connect a browser wallet
            </button>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

export function BottomNav({ path }) {
  const items = useNavItems();
  return (
    <nav className="bottom-nav" aria-label="Primary">
      {items.map((i) => (
        <Link
          key={i.to}
          to={i.to}
          className={`${path === i.to ? "is-active" : ""}${i.staff ? " nav-staff" : ""}`}
          aria-current={path === i.to ? "page" : undefined}
        >
          <Icon name={i.icon} size={22} />
          {i.short}
        </Link>
      ))}
    </nav>
  );
}
