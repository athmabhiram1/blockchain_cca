import Icon, { GoogleMark } from "../lib/Icon.jsx";
import { useWallet } from "../lib/wallet.jsx";

/**
 * Shared "you need to sign in" block. Google is the main path; a browser wallet is tucked
 * under "Advanced" for staff and admins who already use one.
 */
export function GoogleButton({ block, size }) {
  const w = useWallet();
  const label = w.signingIn ? "Opening Google…" : "Sign in with Google";
  return (
    <button
      type="button"
      className={`btn btn-google${size === "sm" ? " btn-sm" : ""}${block ? " btn-block" : ""}`}
      onClick={w.signInWithGoogle}
      disabled={w.signingIn || !w.googleReady}
      aria-busy={w.signingIn}
    >
      <GoogleMark size={20} />
      {label}
    </button>
  );
}

export default function SignInPanel({ title = "Sign in to continue", children }) {
  const w = useWallet();
  return (
    <section className="card stack" aria-label={title}>
      <div className="stack" style={{ gap: 6 }}>
        <h2 className="h3">{title}</h2>
        {children ? <p className="muted">{children}</p> : null}
      </div>
      {w.googleAvailable ? (
        <>
          <div className="row">
            <GoogleButton />
          </div>
          <p className="hint">
            Signing in with Google creates a free wallet for you automatically. You do not need to install anything.
          </p>
        </>
      ) : (
        <div className="notice notice-warn" role="status">
          <Icon name="warning" size={20} />
          <div className="notice-body">
            <strong>Google sign-in is not set up for this deployment.</strong>
            <span>Ask the organiser to add the sign-in key, or connect a browser wallet below.</span>
          </div>
        </div>
      )}
      <details className="tech">
        <summary>Advanced: use a browser wallet instead</summary>
        <div className="stack" style={{ marginTop: 10 }}>
          <p className="hint">For staff and admins who already use a wallet extension such as MetaMask.</p>
          <div className="row">
            <button type="button" className="btn btn-sm" onClick={w.connectWallet} disabled={!w.hasBrowserWallet}>
              <Icon name="wallet" size={18} />
              {w.hasBrowserWallet ? "Connect browser wallet" : "No browser wallet found"}
            </button>
          </div>
        </div>
      </details>
    </section>
  );
}
