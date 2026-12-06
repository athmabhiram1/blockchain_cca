import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  CATEGORY_HELP,
  CATEGORY_LABELS,
  CHAIN_ID,
  configError,
  etherscanTx,
  extractSubmittedId,
  getWriteContract,
  isUserRejection,
  parseTxError,
  shortAddr,
  shortHash,
} from "../lib/contract.js";
import { hashText, saveComplaintText, saveLastId } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile } from "../lib/caseFile.js";
import { CopyButton, Notice, Spinner, StatusStamp, TechDetails } from "../lib/ui.jsx";
import { useWallet } from "../lib/wallet.jsx";
import { useToast } from "../lib/toast.jsx";
import { Link } from "../lib/router.jsx";
import Icon from "../lib/Icon.jsx";
import SignInPanel from "../components/SignInPanel.jsx";
import GasNotice from "../components/GasNotice.jsx";

const MIN_LEN = 20;
const MAX_LEN = 1000;
const DEFAULT_CATEGORY = 1; // Hostel
const STEPS = ["Tell us", "Check", "Done"];

function QrBox({ id }) {
  const [svg, setSvg] = useState(null);
  useEffect(() => {
    let alive = true;
    const url = `${window.location.origin}/check?id=${id}`;
    QRCode.toString(url, { type: "svg", margin: 0, width: 120 })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [id]);
  if (!svg) return null;
  return (
    <div className="qr">
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="small muted">Scan to check #{id}</span>
    </div>
  );
}

export default function SubmitView() {
  const wallet = useWallet();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState(null); // 'approve' | 'recording' | 'rejected' | 'failed' | null
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [storageNote, setStorageNote] = useState(null);
  const headingRef = useRef(null);
  const busyRef = useRef(false);
  const firstRender = useRef(true);

  const trimmed = text.trim();
  const fingerprint = useMemo(() => (trimmed ? hashText(trimmed) : null), [trimmed]);
  const tooShort = trimmed.length < MIN_LEN;
  const tooLong = text.length > MAX_LEN;
  const valid = !tooShort && !tooLong;
  const cfgErr = configError();
  const signedIn = Boolean(wallet.kind && wallet.account);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  function goNext() {
    setTouched(true);
    if (!valid) return;
    setStep(1);
  }

  async function submit() {
    if (busyRef.current || !valid || !ack) return;
    busyRef.current = true;
    setBusy(true);
    setErrorMsg("");
    setPhase("approve");
    try {
      const { signer, address } = await wallet.getSignerInfo();
      const contract = getWriteContract(signer);
      const contentHash = hashText(trimmed);
      const tx = await contract.submitComplaint(contentHash, Number(category));
      setPhase("recording");
      const rc = await tx.wait(1);
      if (rc && (rc.status === 0 || rc.status === 0n)) throw new Error("The record was not saved.");
      const id = extractSubmittedId(rc, contract);
      const saved = saveComplaintText(String(CHAIN_ID), address, id ?? "pending", trimmed);
      if (id != null) saveLastId(id);
      setStorageNote(
        saved.ok
          ? null
          : "This browser could not keep a copy of your text. Your complaint number is still valid. Save your case file below so you can prove your text later."
      );
      setReceipt({
        id,
        txHash: tx.hash,
        blockNumber: rc?.blockNumber != null ? Number(rc.blockNumber) : null,
        fingerprint: contentHash,
        category: Number(category),
        text: trimmed,
      });
      setPhase(null);
      setStep(2);
      wallet.refreshBalance?.();
      toast("Saved to the public record.", "status");
    } catch (err) {
      const msg = parseTxError(err);
      const rejected = isUserRejection(err);
      setErrorMsg(msg);
      setPhase(rejected ? "rejected" : "failed");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function reset() {
    setStep(0);
    setCategory(DEFAULT_CATEGORY);
    setText("");
    setTouched(false);
    setAck(false);
    setPhase(null);
    setErrorMsg("");
    setReceipt(null);
    setStorageNote(null);
  }

  const checkUrl = receipt?.id != null ? `${window.location.origin}/check?id=${receipt.id}` : "";
  const textError = !touched
    ? null
    : tooLong
      ? `Please shorten this to ${MAX_LEN} characters or fewer.`
      : tooShort
        ? `Please write at least ${MIN_LEN} characters so the office can understand (${trimmed.length}/${MIN_LEN}).`
        : null;

  return (
    <div className="container-narrow">
      <header className="page-head no-print">
        <p className="eyebrow">Report a problem</p>
        <h1 className="h1" tabIndex={-1} ref={headingRef}>
          {step === 0 ? "Tell us what happened" : step === 1 ? "Check before you save" : "Your complaint is saved"}
        </h1>
        <p className="lead">Your complaint gets a number you can check at any time. You can write now and sign in when you save it.</p>
      </header>

      <ol className="stepper no-print" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`step${i === step ? " is-current" : ""}${i < step ? " is-done" : ""}`}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="step-dot" aria-hidden="true">{i < step ? <Icon name="check" size={18} /> : i + 1}</span>
            <span>{label}{i < step ? " (done)" : ""}</span>
          </li>
        ))}
      </ol>

      {cfgErr && step < 2 ? <Notice tone="warn" title="Saving is not available yet">{cfgErr}</Notice> : null}

      {step === 0 && (
        <form
          className="card stack-lg"
          onSubmit={(e) => {
            e.preventDefault();
            goNext();
          }}
          noValidate
        >
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="h4">What is this about?</legend>
            <div className="choice-grid">
              {CATEGORY_LABELS.map((label, i) => (
                <label className="choice" key={label}>
                  <input
                    type="radio"
                    name="category"
                    value={i}
                    checked={category === i}
                    onChange={() => setCategory(i)}
                  />
                  <span className="choice-title">{label}</span>
                  <span className="choice-help">{CATEGORY_HELP[i]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="complaint-text" className="h4">What happened, and where?</label>
            <textarea
              id="complaint-text"
              className="textarea"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={textError ? "true" : undefined}
              aria-describedby="complaint-hint complaint-count complaint-err"
            />
            <div className="spread">
              <span id="complaint-hint" className="hint">At least {MIN_LEN} characters. Say what, where and roughly when.</span>
              <span id="complaint-count" className={`counter${tooLong ? " over" : ""}`}>{text.length}/{MAX_LEN}</span>
            </div>
            <div id="complaint-err" role="alert" className="small" style={{ color: "var(--err-ink)" }}>
              {textError}
            </div>
          </div>

          <Notice tone="warn" title="Use fictional details in this demo">
            Do not write real names, roll numbers or accusations. What you write is shown to anyone who looks up your complaint number.
          </Notice>

          <TechDetails label="Show the fingerprint of your text">
            <span>Keccak-256 fingerprint of your text. Only this goes on the public record, not the text itself.</span>
            <code>{fingerprint || "Start typing to see it."}</code>
          </TechDetails>

          <div className="row">
            <button type="submit" className="btn btn-primary">
              Continue
            </button>
          </div>
        </form>
      )}

      {step === 1 && (
        <section className="stack-lg" aria-label="Check your complaint">
          <div className="grid-2">
            <div className="card stack">
              <h2 className="h3">Goes on the public record</h2>
              <dl className="dl">
                <dt>Category</dt>
                <dd>{CATEGORY_LABELS[category]}</dd>
                <dt>Fingerprint</dt>
                <dd><code title={fingerprint}>{shortHash(fingerprint)}</code></dd>
                <dt>Filed by</dt>
                <dd>{signedIn ? <code title={wallet.account}>{shortAddr(wallet.account)}</code> : <span className="muted">Your wallet address, once you sign in</span>}</dd>
              </dl>
            </div>
            <div className="card stack">
              <h2 className="h3">Stays on this device</h2>
              <p className="muted small">Your text is kept in this browser. Keep your case file to prove it later.</p>
              <div className="quote" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{trimmed}</div>
            </div>
          </div>

          <label className="check" htmlFor="ack">
            <input id="ack" type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={busy} />
            <span>I understand this record is public and pseudonymous, and cannot be deleted once saved.</span>
          </label>

          <div aria-live="polite" className="stack">
            {wallet.creatingWallet ? (
              <Notice tone="progress" title="Setting up your wallet">This takes a few seconds. Please keep this page open.</Notice>
            ) : null}
            {phase === "approve" && (
              <Notice tone="progress" title="Waiting for approval">Approve in your wallet if asked.</Notice>
            )}
            {phase === "recording" && (
              <Notice tone="progress" title="Saving to the public record">
                <Spinner label="This usually takes under a minute." />
              </Notice>
            )}
          </div>
          {phase === "rejected" && (
            <Notice tone="warn" title="Nothing was recorded">You can try again.</Notice>
          )}
          {phase === "failed" && (
            <Notice tone="error" title="Could not save your complaint">{errorMsg}</Notice>
          )}

          {signedIn ? (
            <>
              <GasNotice />
              <div className="row spread">
                <button type="button" className="btn btn-quiet" onClick={() => setStep(0)} disabled={busy}>
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={submit}
                  disabled={busy || !ack || !valid || Boolean(cfgErr)}
                  aria-busy={busy}
                >
                  {phase === "rejected" || phase === "failed" ? "Try again" : "Save to the public record"}
                </button>
              </div>
            </>
          ) : (
            <>
              <SignInPanel title="Sign in to file this complaint">
                <p className="muted small">Your text is kept while you sign in.</p>
              </SignInPanel>
              <div className="row">
                <button type="button" className="btn btn-quiet" onClick={() => setStep(0)} disabled={busy}>
                  Back
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {step === 2 && receipt && (
        <section className="stack-lg" aria-label="Filing receipt">
          <article className="slip">
            <div className="slip-head">
              <div>
                <p className="eyebrow">Filing receipt</p>
                <p className="muted small">Complaint number</p>
                <div className="slip-no">#{receipt.id ?? "pending"}</div>
              </div>
              <StatusStamp status={0} animate />
            </div>
            <div className="slip-body">
              <dl className="dl">
                <dt>Category</dt>
                <dd>{CATEGORY_LABELS[receipt.category]}</dd>
              </dl>
              <div>
                <h2 className="h4">What you filed</h2>
                <div className="quote" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{receipt.text}</div>
              </div>
              <div>
                <h2 className="h4">What happens next</h2>
                <ul>
                  <li>The office can see that your complaint was received.</li>
                  <li>Staff move it to “Being looked at”, then write an answer. Their notes and answers are public.</li>
                  <li>Use your complaint number on the Check page to follow progress at any time.</li>
                </ul>
              </div>
              {receipt.id != null && <QrBox id={receipt.id} />}
            </div>
          </article>

          {storageNote ? <Notice tone="warn" title="Text not kept in this browser">{storageNote}</Notice> : null}

          {receipt.id != null && (
            <div className="stack no-print">
              <div className="row">
                <CopyButton value={checkUrl} label="link" onToast={toast} text="Copy link" />
                <button type="button" className="btn" onClick={() => window.print()}>
                  <Icon name="print" size={18} /> Print receipt
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    downloadCaseFile(
                      buildCaseFile({
                        id: receipt.id,
                        category: receipt.category,
                        text: receipt.text,
                        contentHash: receipt.fingerprint,
                        createdAt: Math.floor(Date.now() / 1000),
                      }),
                      toast
                    )
                  }
                >
                  <Icon name="download" size={18} /> Save my case file
                </button>
              </div>
              <p className="hint">The case file keeps your text so you can prove it later, or open it on another device.</p>
              <p><Link to={`/check?id=${receipt.id}`}>Check complaint #{receipt.id}</Link></p>
            </div>
          )}

          <div className="no-print">
            <TechDetails>
              <span>
                Record:{" "}
                {etherscanTx(receipt.txHash) ? (
                  <a href={etherscanTx(receipt.txHash)} target="_blank" rel="noreferrer">{receipt.txHash}</a>
                ) : (
                  receipt.txHash
                )}
              </span>
              {receipt.blockNumber != null && <span>Block: {receipt.blockNumber}</span>}
              <span>Fingerprint (Keccak-256): {receipt.fingerprint}</span>
            </TechDetails>
          </div>

          <div className="row no-print">
            <button type="button" className="btn btn-navy" onClick={reset}>File another</button>
          </div>
        </section>
      )}
    </div>
  );
}
