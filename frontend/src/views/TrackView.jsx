import { useCallback, useEffect, useRef, useState } from "react";
import {
  CHAIN_ID,
  DEPLOY_BLOCK,
  STATUS_HELP,
  buildTimeline,
  buildTimelineUntil,
  categoryLabel,
  configError,
  etherscanTx,
  formatTime,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isUserRejection,
  normalizeComplaint,
  parseTxError,
  shortAddr,
  statusLabel,
  timeAgo,
} from "../lib/contract.js";
import { useWallet } from "../lib/wallet.jsx";
import { useToast } from "../lib/toast.jsx";
import { Link, navigate, useRoute } from "../lib/router.jsx";
import { findLocalText, loadLastId, saveLastId, verifyText } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile, importCaseFile } from "../lib/caseFile.js";
import { ConfirmModal, Empty, Notice, Skeleton, Spinner, StatusStamp, TechDetails } from "../lib/ui.jsx";
import Icon from "../lib/Icon.jsx";
import { GoogleButton } from "../components/SignInPanel.jsx";

const ZERO = "0x0000000000000000000000000000000000000000";

function clock(d) {
  return d.toLocaleTimeString("en-GB", { hour12: false });
}

function describeEvent(ev) {
  switch (ev.kind) {
    case "submitted":
      return { text: "A student reported this problem", tone: "navy" };
    case "status": {
      const { oldStatus: o, newStatus: n } = ev;
      if (o === 0 && n === 1) return { text: "Staff started looking at this", tone: "navy" };
      if (o === 1 && n === 2) return { text: "A written answer was added", tone: "green" };
      if (o === 2 && n === 3) return { text: "Staff marked this case complete (closed by office)", tone: "navy" };
      if (n === 1) return { text: "Staff reopened this case", tone: "amber" };
      return { text: `Status changed to ${statusLabel(n)}`, tone: "navy" };
    }
    case "remark":
      return { text: "Staff added a note", tone: "navy" };
    case "assignee":
      if (!ev.assignee || ev.assignee === ZERO) return { text: "Assignment removed", tone: "navy" };
      if (ev.actor && ev.assignee.toLowerCase() === String(ev.actor).toLowerCase())
        return { text: "Staff took this case", tone: "navy" };
      return { text: `Handed to ${shortAddr(ev.assignee)}`, tone: "navy" };
    case "appeal":
      return { text: "The reporter asked for another look", tone: "amber" };
    default:
      return { text: ev.label || "Update", tone: "navy" };
  }
}

function Journey({ items }) {
  return (
    <ol className="journey">
      {items.map((ev, i) => {
        const d = describeEvent(ev);
        const tx = ev.txHash ? etherscanTx(ev.txHash) : null;
        return (
          <li className="journey-item" style={{ "--i": i }} key={`${ev.txHash}-${ev.logIndex}-${i}`}>
            <span className="journey-dot" data-tone={d.tone} aria-hidden="true" />
            <div className="journey-text">
              <strong>{d.text}</strong>
              {ev.kind === "status" && (
                <span className="small muted"> (now: {statusLabel(ev.newStatus)})</span>
              )}
            </div>
            <div className="journey-time small muted">
              {ev.actor && ev.actor !== ZERO ? <span title={ev.actor}>By {shortAddr(ev.actor)} · </span> : null}
              <time title={ev.at ? formatTime(ev.at) : undefined}>{timeAgo(ev.at)}</time>
            </div>
            {ev.kind === "remark" && ev.note ? <blockquote className="journey-note">{String(ev.note)}</blockquote> : null}
            <TechDetails>
              <div>Block: {String(ev.blockNumber)}</div>
              <div className="break">
                Record: {tx ? (
                  <a href={tx} target="_blank" rel="noreferrer">
                    {ev.txHash}
                  </a>
                ) : (
                  ev.txHash
                )}
              </div>
            </TechDetails>
          </li>
        );
      })}
    </ol>
  );
}

export default function TrackView() {
  const wallet = useWallet();
  const toast = useToast();
  const { query } = useRoute();
  const routeId = query?.id ? String(query.id).trim() : "";
  const activeId = routeId || loadLastId() || "";

  const [input, setInput] = useState(activeId);
  const [inputError, setInputError] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | loading | ready | notfound | error | invalid
  const [errorMsg, setErrorMsg] = useState("");
  const [complaint, setComplaint] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [tlState, setTlState] = useState("idle"); // idle | loading | ok | failed
  const [syncedAt, setSyncedAt] = useState(null);
  const [catchingUp, setCatchingUp] = useState(false);
  const [stale, setStale] = useState(false);
  const [localText, setLocalText] = useState(null);
  const [proof, setProof] = useState("missing");
  const [importMsg, setImportMsg] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [appeal, setAppeal] = useState({ state: "idle", message: "" });
  const seq = useRef(0);
  const fileRef = useRef(null);

  const evalProof = useCallback((c) => {
    const found = findLocalText(String(CHAIN_ID), c.id);
    if (!found) {
      setLocalText(null);
      setProof("missing");
    } else {
      setLocalText(found.text);
      setProof(verifyText(found.text, c.contentHash) ? "match" : "mismatch");
    }
  }, []);

  const loadTimeline = useCallback(async (n, contract, provider, my) => {
    setTlState("loading");
    try {
      const items = await buildTimeline(contract, provider, n, DEPLOY_BLOCK);
      if (my !== seq.current) return;
      setTimeline(items);
      setTlState("ok");
      setSyncedAt(new Date());
    } catch {
      if (my !== seq.current) return;
      setTlState("failed");
    }
  }, []);

  const load = useCallback(
    async (idStr) => {
      const my = ++seq.current;
      setComplaint(null);
      setTimeline(null);
      setTlState("idle");
      setStale(false);
      setCatchingUp(false);
      setAppeal({ state: "idle", message: "" });
      setImportMsg(null);
      const n = Number(idStr);
      if (!idStr) {
        setPhase("idle");
        return;
      }
      if (!/^\d+$/.test(idStr) || !Number.isSafeInteger(n) || n < 1) {
        setPhase("invalid");
        return;
      }
      const cfg = configError();
      if (cfg) {
        setErrorMsg(cfg);
        setPhase("error");
        return;
      }
      setPhase("loading");
      try {
        const provider = getReadProvider();
        const contract = getReadContract(provider);
        let c;
        try {
          c = normalizeComplaint(await contract.getComplaint(n));
        } catch (e) {
          // Contract reverts for unknown numbers; network failures have no revert data.
          const msg = String(e?.shortMessage || e?.message || "");
          if (e?.code === "CALL_EXCEPTION" || /revert|not found|NotFound|unknown/i.test(msg)) {
            if (my === seq.current) setPhase("notfound");
            return;
          }
          throw e;
        }
        if (my !== seq.current) return;
        if (!c || !c.id) {
          setPhase("notfound");
          return;
        }
        setComplaint(c);
        saveLastId(n);
        evalProof(c);
        setPhase("ready");
        loadTimeline(n, contract, provider, my);
      } catch {
        if (my !== seq.current) return;
        setErrorMsg("Could not reach the network. Check your connection and try again.");
        setPhase("error");
      }
    },
    [evalProof, loadTimeline]
  );

  useEffect(() => {
    setInput(activeId);
    setInputError("");
    load(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  function onSubmit(e) {
    e.preventDefault();
    const v = input.trim();
    if (!/^\d+$/.test(v) || Number(v) < 1 || !Number.isSafeInteger(Number(v))) {
      setInputError("Enter the complaint number from your receipt, for example 1.");
      return;
    }
    setInputError("");
    const normalized = String(Number(v));
    if (normalized === activeId) load(normalized);
    else navigate(`/check?id=${normalized}`);
  }

  function refresh() {
    if (complaint) load(String(complaint.id));
  }

  async function refreshAfterAppeal(n) {
    const provider = getReadProvider();
    const contract = getReadContract(provider);
    const my = ++seq.current;
    setTlState("loading");
    setCatchingUp(false);
    setStale(false);
    try {
      const c = normalizeComplaint(await contract.getComplaint(n));
      if (my === seq.current) setComplaint(c);
    } catch {
      /* keep previous */
    }
    try {
      const res = await buildTimelineUntil(contract, provider, n, DEPLOY_BLOCK, (items) => items.some((i) => i.kind === "appeal"), {
        onRetry: () => {
          if (my === seq.current) setCatchingUp(true);
        },
      });
      if (my !== seq.current) return;
      setTimeline(res.items);
      setTlState("ok");
      setSyncedAt(new Date());
      setStale(!res.fresh);
    } catch {
      if (my === seq.current) setTlState("failed");
    } finally {
      if (my === seq.current) setCatchingUp(false);
    }
  }

  async function sendAppeal() {
    if (!complaint) return;
    setConfirmOpen(false);
    setAppeal({ state: "waiting", message: "" });
    try {
      const { signer } = await wallet.getSignerInfo();
      const contract = getWriteContract(signer);
      const tx = await contract.requestAppeal(complaint.id);
      setAppeal({ state: "recording", message: "" });
      const rc = await tx.wait(1);
      if (rc && Number(rc.status) === 0) throw new Error("The record was rejected by the network.");
      wallet.refreshBalance?.();
      setAppeal({ state: "done", message: "" });
      toast("Your request was added to the public record.", "status");
      await refreshAfterAppeal(complaint.id);
    } catch (err) {
      if (isUserRejection(err)) setAppeal({ state: "rejected", message: "" });
      else setAppeal({ state: "failed", message: err?.userMessage || parseTxError(err) });
    }
  }

  async function onImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !complaint) return;
    setImportBusy(true);
    setImportMsg(null);
    try {
      const text = await file.text();
      const res = await importCaseFile(text, { chainId: CHAIN_ID, addressHint: complaint.reporter });
      if (res.id !== complaint.id) throw new Error(`That file is for complaint number ${res.id}, not ${complaint.id}.`);
      evalProof(complaint);
      setImportMsg({ tone: "success", text: "Case file added to this device." });
    } catch (err) {
      setImportMsg({ tone: "error", text: err?.message || "Could not read that file." });
    } finally {
      setImportBusy(false);
    }
  }

  function exportFile() {
    if (!complaint || !localText) return;
    downloadCaseFile(
      buildCaseFile({
        id: complaint.id,
        category: complaint.category,
        text: localText,
        contentHash: complaint.contentHash,
        createdAt: complaint.createdAt,
      }),
      toast
    );
  }

  // ---- derived appeal state
  const c = complaint;
  const signedIn = !!wallet.account;
  const isReporter = !!(c && signedIn && c.reporter.toLowerCase() === wallet.account.toLowerCase());
  const appealable = !!c && (c.status === 2 || c.status === 3);
  const appealBusy = appeal.state === "waiting" || appeal.state === "recording";
  let appealReason = null;
  if (c) {
    if (c.appealRequested) appealReason = "You asked for another look. Staff will see it on their list.";
    else if (!appealable) appealReason = "Asking for another look opens once the case is Answered or Closed by office.";
    else if (!signedIn) appealReason = "signin";
    else if (!isReporter)
      appealReason = `Only the wallet that filed this complaint can ask for another look: ${shortAddr(c.reporter)}`;
  }

  return (
    <div className="container">
      <div className="page-head">
        <h1 className="h1">Check a complaint</h1>
        <p className="muted">Look up any complaint by its number. You do not need a wallet.</p>
      </div>

      <form className="card stack" onSubmit={onSubmit} role="search" noValidate>
        <label className="field" htmlFor="check-id">
          <span className="h4">Complaint number</span>
          <div className="row">
            <input
              id="check-id"
              className="input"
              style={{ fontSize: "1.5rem", minHeight: 52, maxWidth: 220 }}
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-invalid={!!inputError}
              aria-describedby={inputError ? "check-id-err" : undefined}
            />
            <button type="submit" className="btn btn-primary" style={{ minHeight: 52 }} disabled={phase === "loading"}>
              <Icon name="search" size={20} />
              Look up
            </button>
          </div>
        </label>
        {inputError ? (
          <p id="check-id-err" className="small" role="alert" style={{ color: "var(--red, #b3261e)" }}>
            {inputError}
          </p>
        ) : null}
      </form>

      <div aria-live="polite">
        {phase === "loading" && (
          <div className="card stack" aria-busy="true">
            <Skeleton h={28} w="40%" />
            <Skeleton h={18} />
            <Skeleton h={18} w="70%" />
            <Spinner label="Looking up the complaintâ€¦" />
          </div>
        )}

        {phase === "invalid" && (
          <Notice tone="warn" title="That is not a complaint number">
            Use a whole number from your receipt, such as 1 or 12.
          </Notice>
        )}

        {phase === "notfound" && (
          <Empty title={`Complaint #${activeId} not found`}>
            Check the number on your receipt and try again. Numbers start at 1.
          </Empty>
        )}

        {phase === "error" && (
          <Notice
            tone="error"
            title="Could not load this complaint"
            action={
              <button type="button" className="btn btn-sm" onClick={() => load(activeId)}>
                Retry
              </button>
            }
          >
            {errorMsg}
          </Notice>
        )}
      </div>

      {phase === "ready" && c && (
        <div className="stack" style={{ marginTop: 16 }}>
          <section className="slip" aria-label={`Complaint ${c.id}`}>
            <div className="slip-head">
              <div>
                <div className="small muted">Complaint number</div>
                <div className="slip-no">#{c.id}</div>
              </div>
              <div className="small">
                <div>{categoryLabel(c.category)}</div>
                <div className="muted" title={formatTime(c.updatedAt * 1000)}>
                  Updated {timeAgo(c.updatedAt)}
                </div>
              </div>
              <StatusStamp status={c.status} animate />
            </div>
            <div className="slip-body stack">
              <p>
                {STATUS_HELP[c.status]}
                {c.status === 3 && (
                  <>
                    {" "}
                    <strong>Closed by office</strong> means staff marked an answered case complete. It does not mean the
                    reporter agreed, it is not a committee decision, and it does not end the option to ask for another look.
                  </>
                )}
              </p>
              <div className="row">
                {c.appealRequested && (
                  <span className="chip chip-review">
                    <Icon name="help" size={16} />
                    Another look requested
                  </span>
                )}
                <span className="small">
                  {c.assignee && c.assignee !== ZERO ? `Being handled by ${shortAddr(c.assignee)}` : "Not assigned yet"}
                </span>
              </div>
              {localText ? (
                <div className="no-print">
                  <button type="button" className="btn btn-sm" onClick={exportFile}>
                    <Icon name="download" size={16} />
                    Export case file
                  </button>
                </div>
              ) : null}
            </div>
          </section>

          <div className="split">
            <section className="card stack" aria-label="History">
              <div className="spread">
                <h2 className="h3">What has happened</h2>
                <div className="row">
                  <span className="sync" role="status">
                    {tlState === "loading" ? (
                      <>
                        <span className="spin" aria-hidden="true" />
                        {catchingUp ? "Waiting for the network to catch upâ€¦" : "Refreshingâ€¦"}
                      </>
                    ) : syncedAt && tlState === "ok" ? (
                      `Up to date as of ${clock(syncedAt)}`
                    ) : (
                      "Not up to date"
                    )}
                  </span>
                  <button type="button" className="btn btn-sm btn-quiet" onClick={refresh} disabled={tlState === "loading"}>
                    <Icon name="sync" size={16} />
                    Refresh
                  </button>
                </div>
              </div>
              {stale && (
                <Notice
                  tone="warn"
                  action={
                    <button type="button" className="btn btn-sm" onClick={refresh}>
                      Refresh
                    </button>
                  }
                >
                  The network is slow. Your change is saved; refresh in a moment.
                </Notice>
              )}
              {tlState === "loading" && !timeline && (
                <div aria-hidden="true" className="stack">
                  <Skeleton h={18} />
                  <Skeleton h={18} w="80%" />
                  <Skeleton h={18} w="60%" />
                </div>
              )}
              {tlState === "failed" && (
                <Notice
                  tone="warn"
                  title="Could not load the history"
                  action={
                    <button type="button" className="btn btn-sm" onClick={refresh}>
                      Retry
                    </button>
                  }
                >
                  The current status above is still correct.
                </Notice>
              )}
              {timeline && timeline.length === 0 && tlState === "ok" && <p className="muted">No events found yet.</p>}
              {timeline && timeline.length > 0 && <Journey items={timeline} />}
              <p className="small muted">Staff notes and answers are public.</p>
            </section>

            <div className="stack">
              <section className="card stack" aria-label="Is this the text I filed?">
                <h2 className="h3">Is this the text I filed?</h2>
                {proof === "match" && (
                  <Notice tone="success" title="Match">
                    This device has text whose fingerprint matches the public record.
                  </Notice>
                )}
                {proof === "match" && localText && <blockquote className="quote" style={{ whiteSpace: "pre-wrap" }}>{localText}</blockquote>}
                {proof === "missing" && (
                  <Notice tone="info" title="No text on this device">
                    The public record keeps only a fingerprint of the text, not the text. Add your case file to check it.
                  </Notice>
                )}
                {proof === "mismatch" && (
                  <Notice tone="error" title="Does not match">
                    The text saved on this device does not match the public record. It may have been changed. You can add
                    your case file to replace it.
                  </Notice>
                )}
                {proof !== "match" && (
                  <div className="stack no-print">
                    <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Case file" onChange={onImportFile} />
                    <div>
                      <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={importBusy}>
                        <Icon name="upload" size={18} />
                        {importBusy ? "Checking fileâ€¦" : "Add my case file"}
                      </button>
                    </div>
                    {importMsg && <Notice tone={importMsg.tone}>{importMsg.text}</Notice>}
                  </div>
                )}
                <TechDetails>
                  <div className="break">Fingerprint (Keccak-256): {c.contentHash}</div>
                </TechDetails>
              </section>

              <section className="card stack" aria-label="Ask for another look">
                <h2 className="h3">Ask for another look</h2>
                <p className="small">
                  Only the person who filed this complaint can ask, once the case is Answered or Closed by office. Staff then
                  decide whether to reopen it. Asking does not change the status by itself.
                </p>

                {appeal.state === "waiting" && (
                  <Notice tone="progress">Waiting for you to confirmâ€¦</Notice>
                )}
                {appeal.state === "recording" && <Notice tone="progress">Adding this to the public recordâ€¦</Notice>}
                {appeal.state === "done" && (
                  <Notice tone="success">Done. Staff will see your request on their list.</Notice>
                )}
                {appeal.state === "rejected" && <Notice tone="warn">You cancelled the request. Nothing was recorded.</Notice>}
                {appeal.state === "failed" && (
                  <Notice tone="error" title="Could not send the request">
                    {appeal.message}
                  </Notice>
                )}

                {appealReason === "signin" ? (
                  <div className="stack">
                    <p className="small">Sign in to continue</p>
                    <GoogleButton />
                  </div>
                ) : appealReason ? (
                  <>
                    <p className="small" role="status">
                      {appealReason}
                    </p>
                    <div>
                      <button type="button" className="btn" disabled>
                        Ask for another look
                      </button>
                    </div>
                  </>
                ) : (
                  appeal.state !== "done" && (
                    <div>
                      <button type="button" className="btn btn-primary" onClick={() => setConfirmOpen(true)} disabled={appealBusy}>
                        Ask for another look
                      </button>
                    </div>
                  )
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {phase === "idle" && (
        <p className="muted" style={{ marginTop: 16 }}>
          Enter the complaint number from your receipt. Need to file one? <Link to="/report">Report a problem</Link>.
        </p>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Ask for another look?"
        body={
          <>
            <p>This will be added to the public record.</p>
            <p className="small muted">Staff will see your request and decide whether to reopen the case.</p>
          </>
        }
        confirmLabel="Add to public record"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={sendAppeal}
      />
    </div>
  );
}

