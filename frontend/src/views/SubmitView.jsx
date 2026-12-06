import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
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
  statusLabel,
} from "../lib/contract.js";
import { hashText, saveComplaintText, saveLastId } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile } from "../lib/caseFile.js";
import { DEMO_NOTICE } from "../components/Chrome.jsx";
import { useWallet } from "../lib/wallet.jsx";
import { useToast } from "../lib/toast.jsx";
import { Link } from "../lib/router.jsx";
import SignInPanel from "../components/SignInPanel.jsx";
import GasNotice from "../components/GasNotice.jsx";

const MIN_LEN = 20;
const MAX_LEN = 1000;
const DEFAULT_CATEGORY = 1; // Hostel
const STEPS = ["Describe", "Review", "Receipt"];
const STAMP_CLASS = ["is-received", "is-looking", "is-answered", "is-closed"];

async function copyText(value, onToast) {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(String(value));
    onToast?.("Copied to clipboard.", "status");
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = String(value);
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      onToast?.("Copied to clipboard.", "status");
    } catch {
      onToast?.("Copy failed. Select the value manually.", "alert");
    }
  }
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

  const checkUrl = receipt?.id != null ? `${window.location.origin}/?id=${receipt.id}` : "";
  const textError = !touched
    ? null
    : tooLong
      ? `Please shorten this to ${MAX_LEN} characters or fewer.`
      : tooShort
        ? `Please write at least ${MIN_LEN} characters so the office can understand (${trimmed.length}/${MIN_LEN}).`
        : null;

  return (
    <div className="wrap">
      <nav aria-label="Breadcrumb" className="no-print">
        <Link to="/">Home</Link>
        <span> / </span>
        <span aria-current="page">Report a problem</span>
      </nav>

      <header>
        <p>
          <span className="chip">Sepolia testnet</span>
        </p>
        <h1 tabIndex={-1} ref={headingRef}>
          {step === 0 ? "Tell us what happened" : step === 1 ? "Check before you save" : "Your complaint is saved"}
        </h1>
        <p>Your complaint gets a number you can check at any time. You can write now and sign in when you save it.</p>
      </header>

      <ol className="steps no-print" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <div className="banner demo no-print" role="note">
        <p>{DEMO_NOTICE}</p>
      </div>

      {cfgErr && step < 2 ? (
        <div className="banner error" role="alert">
          <p>
            <strong>Saving is not available yet.</strong> {cfgErr}
          </p>
        </div>
      ) : null}

      {step === 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            goNext();
          }}
          noValidate
        >
          <h2>Step 1: Describe</h2>
          <div>
            <label htmlFor="complaint-category">What is this about?</label>
            <select
              id="complaint-category"
              value={category}
              onChange={(e) => setCategory(Number(e.target.value))}
            >
              {CATEGORY_LABELS.map((label, i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ))}
            </select>
            <p>{CATEGORY_HELP[category]}</p>
          </div>

          <div>
            <label htmlFor="complaint-text">What happened, and where?</label>
            <textarea
              id="complaint-text"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={textError ? "true" : undefined}
              aria-describedby="complaint-hint complaint-count complaint-err"
            />
            <p>
              <span id="complaint-hint">At least {MIN_LEN} characters. Say what, where and roughly when.</span>{" "}
              <span id="complaint-count">
                {text.length}/{MAX_LEN}
              </span>
            </p>
            <div id="complaint-err" role="alert">
              {textError}
            </div>
          </div>

          <div className="banner demo">
            <p>
              <strong>Use fictional details in this demo.</strong> Do not write real names, roll numbers or
              accusations. What you write is shown to anyone who looks up your complaint number.
            </p>
          </div>

          <div className="proofbox">
            <p>
              <strong>Keccak-256 fingerprint of your text.</strong> Only this goes on the public record, not the
              text itself.
            </p>
            <code>{fingerprint || "Start typing to see it."}</code>
          </div>

          <div>
            <button type="submit" className="btn primary">
              Continue
            </button>
          </div>
        </form>
      )}

      {step === 1 && (
        <section aria-label="Check your complaint">
          <h2>Step 2: Review</h2>
          <div>
            <section aria-label="Goes on the public record">
              <h3>Goes on the public record</h3>
              <dl className="kv">
                <div>
                  <dt>Category</dt>
                  <dd>{CATEGORY_LABELS[category]}</dd>
                </div>
                <div>
                  <dt>Fingerprint</dt>
                  <dd>
                    <code title={fingerprint}>{shortHash(fingerprint)}</code>
                  </dd>
                </div>
                <div>
                  <dt>Filed by</dt>
                  <dd>
                    {signedIn ? (
                      <code title={wallet.account}>{shortAddr(wallet.account)}</code>
                    ) : (
                      <span>Your wallet address, once you sign in</span>
                    )}
                  </dd>
                </div>
              </dl>
            </section>
            <section aria-label="Stays on this device">
              <h3>Stays on this device</h3>
              <div className="banner privacy">
                <p>Your text is kept in this browser. Keep your case file to prove it later.</p>
              </div>
              <blockquote>{trimmed}</blockquote>
            </section>
          </div>

          <p>
            <label htmlFor="ack">
              <input
                id="ack"
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
                disabled={busy}
              />{" "}
              I understand this record is public and pseudonymous, and cannot be deleted once saved.
            </label>
          </p>

          <div aria-live="polite">
            {wallet.creatingWallet ? <p role="status">Setting up your wallet. This takes a few seconds. Please keep this page open.</p> : null}
            {phase === "approve" && <p role="status">Waiting for approval. Approve in your wallet if asked.</p>}
            {phase === "recording" && <p role="status">Saving to the public record. This usually takes under a minute.</p>}
          </div>
          {phase === "rejected" && (
            <div className="banner privacy" role="status">
              <p>
                <strong>Nothing was recorded.</strong> You can try again.
              </p>
            </div>
          )}
          {phase === "failed" && (
            <div className="banner error" role="alert">
              <p>
                <strong>Could not save your complaint.</strong> {errorMsg}
              </p>
            </div>
          )}

          {signedIn ? (
            <>
              <GasNotice />
              <div>
                <button type="button" className="btn secondary" onClick={() => setStep(0)} disabled={busy}>
                  Back
                </button>{" "}
                <button
                  type="button"
                  className="btn primary"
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
                <p>Your text is kept while you sign in.</p>
              </SignInPanel>
              <div>
                <button type="button" className="btn secondary" onClick={() => setStep(0)} disabled={busy}>
                  Back
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {step === 2 && receipt && (
        <section aria-label="Filing receipt">
          <h2>Step 3: Receipt</h2>
          <div className="receipt">
            <article className="slip pin">
              <div>
                <p>Filing receipt</p>
                <p>Complaint number</p>
                <p>
                  #{receipt.id ?? "pending"}
                </p>
              </div>
              <span className={`stamp ${STAMP_CLASS[0]}`}>{statusLabel(0)}</span>
              <dl className="kv">
                <div>
                  <dt>Record ref</dt>
                  <dd>
                    <code title={receipt.txHash}>{shortHash(receipt.txHash)}</code>{" "}
                    <button type="button" className="btn ghost" onClick={() => copyText(receipt.txHash, toast)}>
                      Copy
                    </button>
                  </dd>
                </div>
                {receipt.blockNumber != null && (
                  <div>
                    <dt>Block</dt>
                    <dd>{receipt.blockNumber}</dd>
                  </div>
                )}
                <div>
                  <dt>Category</dt>
                  <dd>{CATEGORY_LABELS[receipt.category]}</dd>
                </div>
                <div>
                  <dt>Fingerprint (Keccak-256)</dt>
                  <dd>
                    <code title={receipt.fingerprint}>{shortHash(receipt.fingerprint)}</code>
                  </dd>
                </div>
                <div>
                  <dt>Record</dt>
                  <dd>
                    {etherscanTx(receipt.txHash) ? (
                      <a href={etherscanTx(receipt.txHash)} target="_blank" rel="noreferrer">
                        View on Etherscan
                      </a>
                    ) : (
                      receipt.txHash
                    )}
                  </dd>
                </div>
              </dl>
              <div>
                <h3>What you filed</h3>
                <blockquote>{receipt.text}</blockquote>
              </div>
              {receipt.id != null && (
                <div>
                  <QRCodeSVG value={checkUrl} size={120} role="img" aria-label={`QR code linking to complaint ${receipt.id}`} />
                  <p>Scan to check #{receipt.id}</p>
                </div>
              )}
              <div>
                <h3>What happens next</h3>
                <ul>
                  <li>The office can see that your complaint was received.</li>
                  <li>Staff move it to “Being looked at”, then write an answer. Their notes and answers are public.</li>
                  <li>Use your complaint number on the Check page to follow progress at any time.</li>
                </ul>
              </div>
            </article>
          </div>

          {storageNote ? (
            <div className="banner privacy no-print" role="status">
              <p>
                <strong>Text not kept in this browser.</strong> {storageNote}
              </p>
            </div>
          ) : null}

          {receipt.id != null && (
            <div className="no-print">
              <div>
                <button type="button" className="btn ghost" onClick={() => copyText(checkUrl, toast)}>
                  Copy link
                </button>{" "}
                <button type="button" className="btn ghost" onClick={() => window.print()}>
                  Print receipt
                </button>{" "}
                <button
                  type="button"
                  className="btn secondary"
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
                  Save my case file
                </button>
              </div>
              <p>The case file keeps your text so you can prove it later, or open it on another device.</p>
              <p>
                <Link to={`/check?id=${receipt.id}`}>Check complaint #{receipt.id}</Link>
              </p>
            </div>
          )}

          <div className="no-print">
            <button type="button" className="btn primary" onClick={reset}>
              File another
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
