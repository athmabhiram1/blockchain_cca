import { useEffect } from "react";
import { BottomNav, DemoBar, Footer, Header, NetworkBanner } from "./components/Chrome.jsx";
import { configError } from "./lib/contract.js";
import { navigate, useRoute } from "./lib/router.jsx";
import AdminView from "./views/AdminView.jsx";
import HomeView from "./views/HomeView.jsx";
import HowItWorksView from "./views/HowItWorksView.jsx";
import NotFoundView from "./views/NotFoundView.jsx";
import StaffView from "./views/StaffView.jsx";
import SubmitView from "./views/SubmitView.jsx";
import TrackView from "./views/TrackView.jsx";
import { Notice } from "./lib/ui.jsx";

const ROUTES = {
  "/": { view: HomeView, title: "BMS Samadhan · College complaint registry" },
  "/report": { view: SubmitView, title: "Report a problem · BMS Samadhan" },
  "/check": { view: TrackView, title: "Check a complaint · BMS Samadhan" },
  "/how-it-works": { view: HowItWorksView, title: "How it works · BMS Samadhan" },
  "/staff": { view: StaffView, title: "Staff · BMS Samadhan" },
  "/admin": { view: AdminView, title: "Admin · BMS Samadhan" },
};

function SetupRequired() {
  return (
    <div className="container-narrow stack">
      <Notice tone="error" title="Setup required">
        The contract address is not configured, so reading and writing complaints is switched off. Set{" "}
        <code className="mono">VITE_CONTRACT_ADDRESS</code> and <code className="mono">VITE_DEPLOYMENT_BLOCK</code>{" "}
        (plus <code className="mono">VITE_CHAIN_ID</code>) in <code className="mono">frontend/.env</code>, then rebuild.
      </Notice>
      <p className="muted small">{configError()}</p>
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
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header path={path} />
      <DemoBar />
      <NetworkBanner />
      <main id="main" className="main" tabIndex={-1}>
        {needsContract && configError() ? <SetupRequired /> : <View />}
      </main>
      <Footer />
      <BottomNav path={path} />
    </div>
  );
}
