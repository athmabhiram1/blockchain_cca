import { useEffect, useState } from "react";
import { Link } from "./lib/router.jsx";
import { useWallet } from "./lib/wallet.jsx";
import { DEMO_NOTICE, NetworkBanner } from "./components/Chrome.jsx";
import AccountMenu from "./components/AccountMenu.jsx";
import Icon from "./lib/Icon.jsx";
import { CopyButton, Notice } from "./lib/ui.jsx";
import { useToast } from "./lib/toast.jsx";
import { navigate, useRoute } from "./lib/router.jsx";
import {
  CONTRACT_ADDRESS,
  DEPLOY_BLOCK,
  NETWORK_NAME,
  configError,
  etherscanAddress,
  shortAddr,
} from "./lib/contract.js";
import AdminView from "./views/AdminView.jsx";
import HomeView from "./views/HomeView.jsx";
import HowItWorksView from "./views/HowItWorksView.jsx";
import NotFoundView from "./views/NotFoundView.jsx";
import StaffView from "./views/StaffView.jsx";
import SubmitView from "./views/SubmitView.jsx";
import TrackView from "./views/TrackView.jsx";

const ROUTES = {
  "/": { view: HomeView, title: "BMS Samadhan · College complaint registry" },
  "/report": { view: SubmitView, title: "Report a problem · BMS Samadhan" },
  "/check": { view: TrackView, title: "Check a complaint · BMS Samadhan" },
  "/how-it-works": { view: HowItWorksView, title: "How it works · BMS Samadhan" },
  "/staff": { view: StaffView, title: "Staff · BMS Samadhan" },
  "/admin": { view: AdminView, title: "Admin · BMS Samadhan" },
};

/** Role-aware navigation: Staff and Admin appear only for wallets that hold those roles. */
function useNavItems() {
  const w = useWallet();
  const items = [
    { to: "/report", label: "Report a problem", short: "Report", icon: "edit" },
    { to: "/check", label: "Check a complaint", short: "Check", icon: "search" },
    { to: "/how-it-works", label: "How it works", short: "Help", icon: "help" },
  ];
  if (w.isStaff) items.push({ to: "/staff", label: "Staff", short: "Staff", icon: "staff" });
  if (w.isAdmin) items.push({ to: "/admin", label: "Admin", short: "Admin", icon: "admin" });
  return items;
}

function DemoNotice() {
  const [open, setOpen] = useStateLazy();
  return (
    <div className="demo-notice" role="region" aria-label="Demo notice">
      <div className="wrap">
        {open ? (
          <>
            <p>{DEMO_NOTICE}</p>
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
              Hide
            </button>
          </>
        ) : (
          <>
            <span>Demo only. Not an official portal.</span>
            <button type="button" className="btn ghost" onClick={() => setOpen(true)}>
              Show demo notice
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function useStateLazy() {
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
  return [open, set];
}

function ShellHeader({ path }) {
  const items = useNavItems();
  return (
    <header className="topbar">
      <div className="wrap">
        <Link to="/" className="brand" aria-label="BMS Samadhan, home">
          BMS Samadhan
        </Link>
        <nav className="topnav" aria-label="Primary">
          {items.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              aria-current={path === i.to ? "page" : undefined}
            >
              {i.label}
            </Link>
          ))}
        </nav>
        <span className="netbadge">{NETWORK_NAME} testnet</span>
        <AccountMenu />
      </div>
    </header>
  );
}

function ShellFooter() {
  const toast = useToast();
  const link = CONTRACT_ADDRESS ? etherscanAddress(CONTRACT_ADDRESS) : null;
  return (
    <footer>
      <div className="wrap">
        <div>
          <strong>Case Study 9, blockchain seminar project</strong>
          <span className="netbadge">{NETWORK_NAME} testnet</span>
          <span>
            Contract: {CONTRACT_ADDRESS ? shortAddr(CONTRACT_ADDRESS) : "not configured"}
          </span>
          <span>Deployed at block: {DEPLOY_BLOCK || "not configured"}</span>
          {CONTRACT_ADDRESS ? <CopyButton value={CONTRACT_ADDRESS} label="contract address" onToast={toast} /> : null}
          {link ? (
            <a href={link} target="_blank" rel="noreferrer">
              View contract on explorer
            </a>
          ) : null}
        </div>
        <div>
          <Link to="/how-it-works">How this works</Link>
          <Link to="/staff">Staff &amp; admin sign-in</Link>
        </div>
      </div>
    </footer>
  );
}

function TabBar({ path }) {
  const items = useNavItems();
  return (
    <nav className="tabbar no-print" aria-label="Primary">
      {items.map((i) => (
        <Link
          key={i.to}
          to={i.to}
          aria-current={path === i.to ? "page" : undefined}
        >
          <Icon name={i.icon} size={22} />
          {i.short}
        </Link>
      ))}
    </nav>
  );
}

function SetupRequired() {
  return (
    <div className="wrap">
      <Notice tone="error" title="Setup required">
        The contract address is not configured, so reading and writing complaints is switched off. Set{" "}
        <code>VITE_CONTRACT_ADDRESS</code> and <code>VITE_DEPLOYMENT_BLOCK</code>{" "}
        (plus <code>VITE_CHAIN_ID</code>) in <code>frontend/.env</code>, then rebuild.
      </Notice>
      <p>{configError()}</p>
    </div>
  );
}

export default function App() {
  const { path, query } = useRoute();

  // Old links (/?id=7) keep working: send them to the Check page.
  useEffect(() => {
    if (path === "/" && query.id) navigate(`/check?id=${encodeURIComponent(query.id)}`, { replace: true });
  }, [path, query.id]);

  const route = ROUTES[path];
  const View = route?.view ?? NotFoundView;
  const needsContract = path === "/report" || path === "/check" || path === "/staff" || path === "/admin";

  useEffect(() => {
    document.title = route?.title ?? "Page not found · BMS Samadhan";
  }, [route]);

  return (
    <div className="app">
      <a href="#main">
        Skip to content
      </a>
      <ShellHeader path={path} />
      <DemoNotice />
      <NetworkBanner />
      <main id="main" tabIndex={-1}>
        <div className="wrap">
          {needsContract && configError() ? <SetupRequired /> : <View />}
        </div>
      </main>
      <ShellFooter />
      <TabBar path={path} />
    </div>
  );
}
