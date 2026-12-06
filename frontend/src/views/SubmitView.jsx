import { useMemo, useRef, useState } from "react";
import {
  CATEGORY_NAMES,
  CHAIN_ID,
  configError,
  ensureSepolia,
  etherscanTx,
  extractSubmittedId,
  getWriteContract,
  hasInjectedWallet,
  isUserRejection,
  parseTxError,
  shortHash,
  etherscanAddress,
  CONTRACT_ADDRESS,
} from "../lib/contract.js";
import { getActiveSignerInfo, isPrivyConfigured } from "../lib/activeSigner.js";
import { hashText, saveComplaintText, saveLastId } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile } from "../lib/caseFile.js";
import { CopyButton } from "../lib/ui.jsx";

const MIN_LEN = 20;
const MAX_LEN = 1000;

export default function SubmitView({ account, chainId, onToast, onFiled }) {
  const [category, setCategory] = useState(1);
  const [text, setText] = useState("");
  const [step, setStep] = useState(0); // 0 describe, 1 review, 2 receipt
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState(null);
  const [txStage, setTxStage] = useState(null); // pending | confirmed | null
  const [receipt, setReceipt] = useState(null); // { id, txHash, blockNumber }
  const [storageNote, setStorageNote] = useState(null);
  const [error, setError] = useState(null);
  const receiptRef = useRef(null);

  const hash = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return hashText(text.trim());
    } catch {
      return null;
    }
  }, [text]);

  const tooShort = text.trim().length < MIN_LEN;
  const tooLong = text.length > MAX_LEN;
  const valid = !tooShort && !tooLong;
  const cfgErr = configError();
  const wrongNetwork = chainId !== null && chainId !== BigInt(CHAIN_ID);

  async function handleSubmit() {
    setError(null);
    if (!valid || busy) return;
    if (cfgErr) {
      setError(cfgErr);
      return;
    }
    if (!hasInjectedWallet() && !account) {
      const msg = isPrivyConfigured()
        ? "No wallet connected — continue with Email / Google or connect MetaMask to file. You can still track a complaint by ID."
        : "No wallet detected — you can still track a complaint by ID. Install MetaMask to file.";
      setError(msg);
      return;
    }
    setBusy(true);
    setTxStage("pending");
    try {
      const { signer, address, chainId: netId } = await getActiveSignerInfo();
      if (netId !== BigInt(CHAIN_ID)) {
        setError("Switch to Sepolia to submit or update.");
        setTxStage(null);
        setBusy(false);
        return;
      }
      const contract = getWriteContract(signer);
      const contentHash = hashText(text.trim());
      onToast("Waiting for confirmation… confirm in your wallet to register your complaint.", "status");
      const tx = await contract.submitComplaint(contentHash, Number(category));
      setTxHash(tx.hash);
      onToast("Waiting for confirmation… recording on Sepolia.", "status");
      const rc = await tx.wait(1);
      if (rc && (rc.status === 0 || rc.status === 0n)) throw new Error("Transaction failed.");
      const id = extractSubmittedId(rc, contract);
      const saved = saveComplaintText(String(netId), address, id ?? "pending", text.trim());
      if (id != null) saveLastId(id);
      setStorageNote(
        saved.ok
          ? "Your description was saved in this browser and verified against the on-chain fingerprint."
          : "Browser storage is unavailable (private mode or full) — your complaint ID and transaction below are still valid. Copy them now."
      );
      setReceipt({ id, txHash: tx.hash, blockNumber: rc?.blockNumber != null ? Number(rc.blockNumber) : null });
      setTxStage("confirmed");
      setStep(2);
      onToast(id != null ? `Confirmed on-chain. Complaint #${id} recorded.` : "Confirmed on-chain.", "status");
      if (id != null && onFiled) onFiled(id);
      requestAnimationFrame(() => receiptRef.current?.focus?.());
    } catch (err) {
      setTxStage(null);
      const msg = isUserRejection(err) ? "You rejected the request." : parseTxError(err);
      setError(msg);
      onToast(msg, "alert");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="view">
      <h1 className="page-title">File a complaint</h1>
      <ol className="steps" aria-label="Filing progress">
        {["Describe", "Review", "Receipt"].map((s, i) => (
          <li
            key={s}
            className={i === step ? "step current" : i < step ? "step done" : "step"}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="step-n">{i + 1}</span> {s}
          </li>
        ))}
      </ol>

      <div className="banner demo" role="note">
        <strong>Demo on Sepolia testnet — data resets and has no official standing.</strong>
        <span>
          {" "}
          Use fictional complaints. Do not enter real names, IDs, or accusations. This is not an official
          institutional grievance portal.
        </span>
      </div>

      <div className="banner privacy" role="note">
        Only a fingerprint (hash) and the status go on the blockchain. Your description stays in this browser.
        Don&apos;t include your phone number, address, or anyone&apos;s full name.
      </div>

      {cfgErr && (
        <div className="banner error" role="alert">
          {cfgErr}
        </div>
      )}
      {wrongNetwork && (
        <div className="banner error" role="alert">
          Switch to Sepolia to submit or update.{" "}
          <button
            type="button"
            className="btn secondary sm"
            onClick={async () => {
              const r = await ensureSepolia().catch(() => "failed");
              if (r === "rejected") onToast("You rejected the request.", "alert");
              else if (r === "failed") onToast("Transaction failed. Could not switch networks.", "alert");
            }}
          >
            Switch to Sepolia
          </button>
        </div>
      )}

      {step === 0 && (
        <div className="two-col">
          <section className="card" aria-label="Complaint form">
            <h2>Describe the issue</h2>
            <label htmlFor="complaint-category" className="field-label">
              Category
            </label>
            <select
              id="complaint-category"
              value={category}
              onChange={(e) => setCategory(Number(e.target.value))}
            >
              {CATEGORY_NAMES.map((c, i) => (
                <option key={c} value={i}>
                  {c}
                </option>
              ))}
            </select>
            <label htmlFor="complaint-text" className="field-label">
              Description <span className="muted">({MIN_LEN}–{MAX_LEN} characters, no login required)</span>
            </label>
            <textarea
              id="complaint-text"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Example (fictional): Water cooler on Block C, 2nd floor has not worked for three days…"
              aria-describedby="char-count hash-preview"
              maxLength={MAX_LEN + 50}
            />
            <div className="row-between">
              <span id="char-count" className="muted small">
                {text.trim().length}/{MAX_LEN} characters
              </span>
              {tooLong && <span className="field-err">Keep it under {MAX_LEN} characters.</span>}
            </div>
            <div id="hash-preview" className="hash-box" aria-live="off">
              <span className="muted small">On-chain fingerprint (keccak256 of your text):</span>
              <code className="mono">{hash ? shortHash(hash) : "—"}</code>{" "}
              {hash && <CopyButton value={hash} label="fingerprint" onToast={onToast} />}
            </div>
            {error && (
              <p className="field-err" role="alert">
                {error}
              </p>
            )}
            <div className="action-bar">
              <button type="button" className="btn primary" disabled={!valid || busy} onClick={() => setStep(1)}>
                Review →
              </button>
              {tooShort && text.length > 0 && (
                <span className="muted small">Write at least {MIN_LEN} characters to continue.</span>
              )}
            </div>
          </section>
          <aside className="card next-box" aria-label="What happens next">
            <h2>What happens next</h2>
            <p>
              What happens next: your complaint is recorded (usually under 30 seconds). Staff review typically takes
              3 working days. Keep your complaint ID — you need nothing else to track it.
            </p>
            <p className="muted small">No account needed to track. Only filing requires a wallet.</p>
          </aside>
        </div>
      )}

      {step === 1 && (
        <section className="card" aria-label="Review your complaint">
          <h2>Review before recording</h2>
          <dl className="def">
            <div>
              <dt>Category</dt>
              <dd>{CATEGORY_NAMES[category]}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd className="preserve">{text.trim()}</dd>
            </div>
            <div>
              <dt>Fingerprint</dt>
              <dd>
                <code className="mono">{hash}</code>
              </dd>
            </div>
            <div>
              <dt>What is public</dt>
              <dd>Only the fingerprint (hash), category, reporter address and status go on-chain.</dd>
            </div>
            <div>
              <dt>What stays local</dt>
              <dd>Your description text stays in this browser only.</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>Sepolia testnet · no funds move · a small gas fee applies</dd>
            </div>
          </dl>
          {txHash && (
            <p className="muted small" role="status">
              Waiting for confirmation…{" "}
              <a href={etherscanTx(txHash)} target="_blank" rel="noreferrer">
                tx {shortHash(txHash)} ↗
              </a>{" "}
              (usually &lt; 30 s). Keep this tab open.
            </p>
          )}
          {txStage === "pending" && !txHash && (
            <p className="muted small" role="status" aria-busy="true">
              Waiting for confirmation…
            </p>
          )}
          {error && (
            <p className="field-err" role="alert">
              {error}
            </p>
          )}
          <div className="action-bar">
            <button type="button" className="btn secondary" onClick={() => setStep(0)} disabled={busy}>
              ← Back
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={handleSubmit}
              disabled={busy || wrongNetwork || !valid}
              aria-busy={busy}
            >
              {busy ? "Waiting for confirmation…" : "Confirm in MetaMask"}
            </button>
          </div>
        </section>
      )}

      {step === 2 && receipt && (
        <section className="card receipt" aria-label="Filing receipt" tabIndex={-1} ref={receiptRef}>
          <h2 tabIndex={-1}>Confirmed on-chain.</h2>
          <p className="receipt-id">
            Complaint ID <strong className="mono">#{receipt.id ?? "pending"}</strong>{" "}
            {receipt.id != null && <CopyButton value={String(receipt.id)} label="complaint ID" onToast={onToast} />}
          </p>
          <dl className="def">
            <div>
              <dt>Transaction</dt>
              <dd>
                <a href={etherscanTx(receipt.txHash)} target="_blank" rel="noreferrer">
                  View on Sepolia Etherscan ↗
                </a>{" "}
                <code className="mono" title={receipt.txHash}>
                  {shortHash(receipt.txHash)}
                </code>{" "}
                <CopyButton value={receipt.txHash} label="transaction hash" onToast={onToast} />
              </dd>
            </div>
            {receipt.blockNumber != null && (
              <div>
                <dt>Block</dt>
                <dd className="mono">{receipt.blockNumber}</dd>
              </div>
            )}
            <div>
              <dt>Fingerprint</dt>
              <dd>
                <code className="mono" title={hash || ""}>
                  {hash}
                </code>{" "}
                {hash && <CopyButton value={hash} label="fingerprint" onToast={onToast} />}
              </dd>
            </div>
            <div>
              <dt>Contract</dt>
              <dd>
                <a href={etherscanAddress(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
                  View contract on Sepolia Etherscan ↗
                </a>
              </dd>
            </div>
          </dl>
          {storageNote && <p className="muted small">{storageNote}</p>}
          <p className="muted small">
            What happens next: your complaint is recorded (usually under 30 seconds). Staff review typically takes 3
            working days. Keep your complaint ID — you need nothing else to track it.
          </p>
          <div className="action-bar no-print">
            <button type="button" className="btn secondary" onClick={() => window.print()}>
              Print receipt
            </button>
            <button
              type="button"
              className="btn secondary"
              disabled={receipt.id == null}
              onClick={() =>
                downloadCaseFile(
                  buildCaseFile({
                    id: receipt.id,
                    category,
                    text: text.trim(),
                    contentHash: hash,
                    createdAt: Math.floor(Date.now() / 1000),
                  }),
                  onToast
                )
              }
            >
              Export case file
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setText("");
                setReceipt(null);
                setTxHash(null);
                setTxStage(null);
                setStep(0);
              }}
            >
              File another
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
