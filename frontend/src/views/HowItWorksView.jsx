import { COIN_NAME, FAUCET_LINKS, IS_SEPOLIA, NETWORK_LABEL } from "../lib/contract.js";
import Icon from "../lib/Icon.jsx";
import { Link } from "../lib/router.jsx";

const TOC = [
  ["wallet", "Why you sign in"],
  ["coins", "Free test coins"],
  ["public", "What is public"],
  ["stages", "What the stages mean"],
  ["limits", "What this cannot do"],
  ["terms", "Plain-word glossary"],
];

function Flow() {
  const steps = [
    ["Your browser", "Writes your text and makes a fingerprint. The text stays here."],
    ["Your wallet", "Signs in with Google and approves saving the fingerprint."],
    ["The registry", "A program that follows fixed rules about who can change what."],
    ["The public record", "Anyone can read it. Nobody can quietly edit it."],
  ];
  return (
    <ol className="grid-4" style={{ listStyle: "none", padding: 0, margin: 0 }} aria-label="How a complaint travels">
      {steps.map(([t, d], i) => (
        <li className="num-card" key={t}>
          <span className="num">{i + 1}</span>
          <h3 className="h4">{t}</h3>
          <p className="muted small">{d}</p>
        </li>
      ))}
    </ol>
  );
}

function Lifecycle() {
  return (
    <>
      <div className="only-desktop card" role="img" aria-label="Received leads to Being looked at, then Answered, then Closed by office. Staff can reopen an Answered or Closed case back to Being looked at. The reporter can ask for another look on an Answered or Closed case, which does not change the status by itself.">
        <svg viewBox="0 0 800 230" width="100%" style={{ display: "block" }} aria-hidden="true" focusable="false">
          {[
            { x: 10, w: 160, t: "Received", fill: "#ffeee1", stroke: "#9a5b13", ink: "#6b3b00" },
            { x: 215, w: 190, t: "Being looked at", fill: "#edf0ff", stroke: "#1b2a4a", ink: "#1b2a4a" },
            { x: 450, w: 150, t: "Answered", fill: "#e6f4ec", stroke: "#1e6b45", ink: "#005230" },
            { x: 645, w: 150, t: "Closed by office", fill: "#f3f0eb", stroke: "#5f5e5a", ink: "#31302d" },
          ].map((b) => (
            <g key={b.t}>
              <rect x={b.x} y="85" width={b.w} height="56" rx="4" fill={b.fill} stroke={b.stroke} strokeWidth="2" />
              <text x={b.x + b.w / 2} y="119" textAnchor="middle" fontSize="18" fontWeight="600" fill={b.ink} fontFamily="IBM Plex Sans, sans-serif">
                {b.t}
              </text>
            </g>
          ))}
          {[[170, 215], [405, 450], [600, 645]].map(([a, b]) => (
            <g key={a}>
              <line x1={a} y1="113" x2={b - 6} y2="113" stroke="#1b2a4a" strokeWidth="2" />
              <polygon points={`${b - 8},107 ${b},113 ${b - 8},119`} fill="#1b2a4a" />
            </g>
          ))}
          <path d="M 525 85 L 525 40 L 310 40 L 310 80" fill="none" stroke="#7a1c1c" strokeWidth="2" />
          <polygon points="304,74 310,84 316,74" fill="#7a1c1c" />
          <path d="M 720 85 L 720 40 L 525 40" fill="none" stroke="#7a1c1c" strokeWidth="2" />
          <text x="420" y="28" textAnchor="middle" fontSize="16" fontWeight="600" fill="#7a1c1c" fontFamily="IBM Plex Sans, sans-serif">
            Staff can reopen
          </text>
          <rect x="450" y="170" width="345" height="48" rx="4" fill="#faf7f2" stroke="#c9a227" strokeWidth="2" strokeDasharray="6 4" />
          <text x="622" y="200" textAnchor="middle" fontSize="16" fontWeight="600" fill="#1b2a4a" fontFamily="IBM Plex Sans, sans-serif">
            Reporter asks for another look
          </text>
        </svg>
        <p className="small muted" style={{ marginTop: 8 }}>
          Asking for another look does not change the status by itself. It tells staff, and it stops staff from closing
          the case until they review it.
        </p>
      </div>
      <ol className="only-mobile stack" style={{ margin: 0, paddingLeft: 20 }}>
        <li><strong>Received</strong>, then <strong>Being looked at</strong>, then <strong>Answered</strong>, then <strong>Closed by office</strong>.</li>
        <li>Staff can <strong>reopen</strong> an Answered or Closed case. It goes back to Being looked at.</li>
        <li>The person who filed it can <strong>ask for another look</strong> on an Answered or Closed case. This does not change the status. It tells staff and blocks closing until they review.</li>
      </ol>
    </>
  );
}

export default function HowItWorksView() {
  return (
    <div className="container">
      <header className="page-head">
        <span className="eyebrow">Case Study 9 · plain guide</span>
        <h1 className="h1">How BMS Samadhan works</h1>
        <p className="lead">What is saved publicly, what stays with you, and what the rules guarantee and do not guarantee.</p>
      </header>

      <div className="split-even" style={{ gridTemplateColumns: "minmax(0, 220px) minmax(0, 1fr)", gap: 40 }}>
        <nav aria-label="On this page" className="only-desktop" style={{ position: "sticky", top: 96 }}>
          <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 8 }}>
            {TOC.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} style={{ fontWeight: 600 }}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="stack-xl" style={{ minWidth: 0 }}>
          <section className="stack" aria-labelledby="flow-h">
            <h2 id="flow-h" className="h2 h-rule">The journey of a complaint</h2>
            <Flow />
          </section>

          <section id="wallet" className="stack" aria-labelledby="wallet-h">
            <h2 id="wallet-h" className="h2 h-rule">Why you sign in</h2>
            <p>
              Saving to the registry needs proof of who is doing it. A <strong>wallet</strong> is that proof: a private
              key that only you control, and a public address that looks like <code className="mono">0x7A1c…9fE4</code>.
            </p>
            <p>
              You do not need to install anything. <strong>Sign in with Google</strong> and a wallet is created for you.
              Your complaint is linked to that wallet address, not to your name. The address is public, so this is
              pseudonymous, not anonymous.
            </p>
          </section>

          <section id="coins" className="stack" aria-labelledby="coins-h">
            <h2 id="coins-h" className="h2 h-rule">Free test coins</h2>
            <p>
              This demo runs on <strong>{NETWORK_LABEL}</strong>. Every change to the registry costs a tiny network
              fee, paid in {COIN_NAME}, which have no real value. A new wallet starts with none.
            </p>
            <ol className="steps-list">
              <li><span>Open the account menu (top right) and copy your wallet address.</span></li>
              <li>
                <span>
                  Paste it into a faucet
                  {IS_SEPOLIA ? (
                    <>
                      , for example{" "}
                      {FAUCET_LINKS.map((f, i) => (
                        <span key={f.url}>
                          {i ? " or " : ""}
                          <a href={f.url} target="_blank" rel="noreferrer">{f.name}</a>
                        </span>
                      ))}
                    </>
                  ) : null}
                  .
                </span>
              </li>
              <li><span>Wait a minute, then press refresh in the account menu. You only do this once.</span></li>
            </ol>
          </section>

          <section id="public" className="stack" aria-labelledby="public-h">
            <h2 id="public-h" className="h2 h-rule">What is public, and what is not</h2>
            <div className="grid-2">
              <div className="card card-gold stack" style={{ gap: 8 }}>
                <h3 className="h4" style={{ color: "var(--maroon)" }}>Public on the record</h3>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  <li>Complaint number, topic and status</li>
                  <li>Which wallet filed it, and who handles it</li>
                  <li>Dates and times of each step</li>
                  <li>Every note and answer staff write</li>
                  <li>A Keccak-256 fingerprint of your text</li>
                </ul>
              </div>
              <div className="card stack" style={{ gap: 8 }}>
                <h3 className="h4" style={{ color: "var(--navy)" }}>Stays on your device</h3>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  <li>The words you wrote</li>
                  <li>Your case file, if you save one</li>
                </ul>
                <p className="small muted">
                  A fingerprint is a short code made from your text. Change one comma and the code changes. Later you
                  can show your text matches the record, without having put the text on it.
                </p>
              </div>
            </div>
          </section>

          <section id="stages" className="stack" aria-labelledby="stages-h">
            <h2 id="stages-h" className="h2 h-rule">What the stages mean</h2>
            <Lifecycle />
            <dl className="dl">
              <dt>Received</dt><dd>Filed. Staff have not started yet.</dd>
              <dt>Being looked at</dt><dd>A staff member is working on it.</dd>
              <dt>Answered</dt><dd>Staff wrote a public answer.</dd>
              <dt>Closed by office</dt>
              <dd>Staff marked an answered case administratively complete. It is not the same as you agreeing, and it is not the end of asking for another look.</dd>
            </dl>
          </section>

          <section id="limits" className="stack" aria-labelledby="limits-h">
            <h2 id="limits-h" className="h2 h-rule">What this cannot do</h2>
            <ul className="stack" style={{ margin: 0, paddingLeft: 20, gap: 8 }}>
              <li>It cannot hide who filed a complaint. Wallet addresses are public.</li>
              <li>It cannot hide staff answers. They are permanent and public.</li>
              <li>It cannot recover your text if you lose your device and have no case file.</li>
              <li>It is a seminar demo, not an official portal. Use made-up complaints only.</li>
              <li>Admins manage who is staff, but cannot handle complaints unless they are also staff.</li>
            </ul>
          </section>

          <section id="terms" className="stack" aria-labelledby="terms-h">
            <h2 id="terms-h" className="h2 h-rule">Plain-word glossary</h2>
            <dl className="dl">
              <dt>Wallet</dt><dd>Your account for signing actions. Google sign-in makes one for you.</dd>
              <dt>Fingerprint</dt><dd>A short code made from your text (Keccak-256). It proves the text was not changed.</dd>
              <dt>Record</dt><dd>One saved action, such as filing a complaint or adding an answer.</dd>
              <dt>Block</dt><dd>A numbered batch of records. It shows when something was saved.</dd>
              <dt>Network fee</dt><dd>A tiny charge, in test coins here, for saving a record.</dd>
              <dt>Role</dt><dd>What an account is allowed to do: student, staff or admin.</dd>
            </dl>
          </section>

          <div className="row">
            <Link to="/report" className="btn btn-primary">
              Report a problem <Icon name="arrow" size={18} />
            </Link>
            <Link to="/check" className="btn">Check a complaint</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
