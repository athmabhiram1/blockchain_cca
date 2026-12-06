import { useEffect, useState } from "react";
import { GoogleButton } from "../components/SignInPanel.jsx";
import { COIN_NAME, configError, loadRegistryStats } from "../lib/contract.js";
import Icon from "../lib/Icon.jsx";
import { Link, navigate } from "../lib/router.jsx";
import { Skeleton, TechDetails } from "../lib/ui.jsx";
import { useWallet } from "../lib/wallet.jsx";

/** A made-up complaint, clearly labelled. It shows visitors what a case history looks like. */
function ExampleSlip() {
  const events = [
    { tone: "default", text: "A student reported this problem", when: "4 days ago", tech: "Record 0x4e9a…1b2c · Block 7,101,204" },
    { tone: "navy", text: "Staff member 0x4B…2c18 started looking at this", when: "3 days ago", tech: "Record 0x6f01…33d9 · Block 7,102,915" },
    { tone: "navy", text: "Staff added a note", note: "Plumbing crew has ordered a spare valve.", when: "3 days ago", tech: "Record 0x2d44…77a1 · Block 7,103,108" },
    { tone: "green", text: "A written answer was added", note: "Valve replaced and tested on Friday afternoon.", when: "2 days ago", tech: "Record 0x9a8b…44c2 · Block 7,104,882" },
  ];
  return (
    <article className="slip reveal" aria-label="Example complaint">
      <header className="slip-head">
        <div className="stack" style={{ gap: 4 }}>
          <span className="example-tag">Example, not real data</span>
          <span className="small muted">Complaint number</span>
          <span className="slip-no">#1</span>
          <span className="small" style={{ fontWeight: 600 }}>
            Hostel · updated 2 days ago
          </span>
        </div>
        <span className="stamp stamp-resolved stamp-in">
          <Icon name="check" size={20} />
          Answered
        </span>
      </header>
      <div className="slip-body">
        <p className="quote">&ldquo;Water cooler on the 3rd floor of Block C is broken.&rdquo;</p>
        <ol className="journey" aria-label="Example history">
          {events.map((e, i) => (
            <li className="journey-item" key={e.text} style={{ "--i": i }}>
              <span className="journey-dot" data-tone={e.tone === "default" ? undefined : e.tone} aria-hidden="true" />
              <span className="journey-text">{e.text}</span>
              {e.note ? <span className="journey-note">{e.note}</span> : null}
              <span className="journey-time">{e.when}</span>
              <TechDetails>
                <span>{e.tech}</span>
              </TechDetails>
            </li>
          ))}
        </ol>
      </div>
    </article>
  );
}

function Stats() {
  const [stats, setStats] = useState(undefined); // undefined = loading, null = unavailable
  useEffect(() => {
    let live = true;
    if (configError()) {
      setStats(null);
      return undefined;
    }
    loadRegistryStats().then((s) => live && setStats(s));
    return () => {
      live = false;
    };
  }, []);
  if (stats === null) return null;
  const cells = [
    { label: "Filed", value: stats?.total },
    { label: "Being looked at", value: stats?.lookingAt },
    { label: "Answered", value: stats?.answered },
  ];
  return (
    <section aria-labelledby="stats-h" className="stack">
      <h2 id="stats-h" className="h2 h-rule">
        On this registry now
      </h2>
      <div className="grid-3" aria-live="polite">
        {cells.map((c) => (
          <div className="kpi" key={c.label}>
            {stats === undefined ? <Skeleton h={40} w={80} /> : <span className="kpi-num">{c.value}</span>}
            <span className="kpi-label">{c.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomeView() {
  const w = useWallet();
  const [num, setNum] = useState("");

  function check(e) {
    e.preventDefault();
    const n = Number(num);
    navigate(Number.isInteger(n) && n > 0 ? `/check?id=${n}` : "/check");
  }

  return (
    <div className="container stack-xl">
      <section className="hero" aria-labelledby="hero-h">
        <div className="stack-lg">
          <div className="stack">
            <h1 id="hero-h" className="display">
              Report a campus problem. Watch it get answered.
            </h1>
            <p className="lead">
              Your complaint gets a number anyone can check, and its history can&apos;t be quietly rewritten.
            </p>
          </div>
          <div className="hero-actions">
            <Link to="/report" className="btn btn-primary">
              Report a problem
              <Icon name="arrow" size={18} />
            </Link>
            <form className="hero-check" onSubmit={check} aria-label="Check a complaint number">
              <label htmlFor="home-check" className="sr-only">
                Complaint number
              </label>
              <input
                id="home-check"
                className="input"
                inputMode="numeric"
                placeholder="Complaint number, e.g. 1"
                value={num}
                onChange={(e) => setNum(e.target.value.replace(/[^0-9]/g, ""))}
              />
              <button type="submit" className="btn">
                Check
              </button>
            </form>
          </div>
          {!w.kind && w.googleAvailable ? (
            <div className="row">
              <GoogleButton />
              <span className="hint">No app to install. Google creates your free wallet.</span>
            </div>
          ) : null}
        </div>
        <ExampleSlip />
      </section>

      <section aria-labelledby="next-h" className="stack">
        <h2 id="next-h" className="h2 h-rule">
          What happens next
        </h2>
        <div className="grid-4">
          {[
            ["1", "Report it", "Write what happened. Your words stay on your device."],
            ["2", "Staff look at it", "A staff member picks up your complaint number."],
            ["3", "You get a written answer", "Staff must write a reason, and it is public."],
            ["4", "Ask for another look", "If you disagree, you can ask staff to review it again."],
          ].map(([n, t, d]) => (
            <div className="num-card" key={n}>
              <span className="num">{n}</span>
              <h3 className="h4">{t}</h3>
              <p className="muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="see-h" className="stack">
        <h2 id="see-h" className="h2 h-rule">
          Who can see what
        </h2>
        <div className="card grid-2">
          <div className="stack" style={{ gap: 6 }}>
            <h3 className="h4" style={{ color: "var(--maroon)" }}>
              Visible to everyone
            </h3>
            <p>The topic, status, who is handling it, dates, and the written answers staff add.</p>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <h3 className="h4" style={{ color: "var(--navy)" }}>
              Stays on your device
            </h3>
            <p>What you actually wrote. Only a Keccak-256 fingerprint of it is recorded publicly.</p>
          </div>
        </div>
        <p className="small muted">Don&apos;t write real names or accusations. This is a demo.</p>
      </section>

      <div className="split">
        <section aria-labelledby="wallet-h" className="card stack">
          <h2 id="wallet-h" className="h3 h-rule">
            Sign in with Google, no wallet app needed
          </h2>
          <ol className="steps-list">
            <li>
              <span>
                <strong>Sign in with Google.</strong> We create a free wallet for you in the background.
              </span>
            </li>
            <li>
              <span>
                <strong>Get free {COIN_NAME}.</strong> This demo runs on a test network, so saving a complaint costs a
                few free test coins with no real value. You only do this once.
              </span>
            </li>
            <li>
              <span>
                <strong>Report your problem</strong> and keep your complaint number.
              </span>
            </li>
          </ol>
          <Link to="/how-it-works" className="small" style={{ fontWeight: 600 }}>
            Read the step-by-step guide
          </Link>
        </section>
        <Stats />
      </div>

      <aside aria-labelledby="limits-h" className="card card-gold stack">
        <h2 id="limits-h" className="h3">
          Honest limits
        </h2>
        <ul className="stack" style={{ margin: 0, paddingLeft: 20, gap: 8 }}>
          <li>
            <strong>Pseudonymous, not anonymous.</strong> People can see which wallet filed a complaint.
          </li>
          <li>
            <strong>Tamper-evident, not hidden.</strong> Staff answers, times and status changes are public.
          </li>
          <li>
            <strong>The fingerprint proves your text was not changed.</strong> It does not hide it, and short texts
            can be guessed.
          </li>
          <li>
            <strong>Closed by office</strong> means staff marked an answered case administratively complete. It is not
            the same as you agreeing, and you can still ask for another look.
          </li>
        </ul>
      </aside>
    </div>
  );
}
