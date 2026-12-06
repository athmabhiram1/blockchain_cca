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
  shortHash,
  statusLabel,
  timeAgo,
} from "../lib/contract.js";
import { useWallet } from "../lib/wallet.jsx";
import { useToast } from "../lib/toast.jsx";
import { Link, navigate, useRoute } from "../lib/router.jsx";
import { findLocalText, loadLastId, saveLastId, verifyText } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile, importCaseFile } from "../lib/caseFile.js";
import { ConfirmModal } from "../lib/ui.jsx";
import { GoogleButton } from "../components/SignInPanel.jsx";

const ZERO = "0x0000000000000000000000000000000000000000";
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

function clock(d) {
  return d.toLocaleTimeString("en-GB", { hour12: false });
}

function describeEvent(ev) {
  switch (ev.kind) {
    case "submitted":
      return { text: "A student reported this problem", dot: STAMP_CLASS[0] };
    case "status": {
      const { oldStatus: o, newStatus: n } = ev;
      if (o === 0 && n === 1) return { text: "Staff started looking at this", dot: STAMP_CLASS[1] };
      if (o === 1 && n === 2) return { text: "A written answer was added", dot: STAMP_CLASS[2] };
      if (o === 2 && n === 3) return { text: "Staff marked this case complete (closed by office)", dot: STAMP_CLASS[3] };
      if (n === 1) return { text: "Staff reopened this case", dot: STAMP_CLASS[1] };
      return { text: `Status changed to ${statusLabel(n)}`, dot: STAMP_CLASS[n] ?? STAMP_CLASS[1] };
    }
    case "remark":
      return { text: "Staff added a note", dot: STAMP_CLASS[1] };
    case "assignee":
      if (!ev.assignee || ev.assignee === ZERO) return { text: "Assignment removed", dot: STAMP_CLASS[1] };
      if (ev.actor && ev.assignee.toLowerCase() === String(ev.actor).toLowerCase())
        return { text: "Staff took this case", dot: STAMP_CLASS[1] };
      return { text: `Handed to ${shortAddr(ev.assignee)}`, dot: STAMP_CLASS[1] };
    case "appeal":
      return { text: "The reporter asked for another look", dot: "is-appeal" };
    default:
      return { text: ev.label || "Update", dot: STAMP_CLASS[1] };
  }
}

function Journey({ items, onToast }) {
  return (
    <ol className="timeline">
      {items.map((ev, i) => {
        const d = describeEvent(ev);
        const tx = ev.txHash ? etherscanTx(ev.txHash) : null;
        return (
          <li className="t-ev" key={`${ev.txHash}-${ev.logIndex}-${i}`}>
            <span className={`t-dot ${d.dot}`} aria-hidden="true" />
            <div className="t-title">
              <strong>{d.text}</strong>
              {ev.kind === "status" && <span> (now: {statusLabel(ev.newStatus)})</span>}
            </div>
            <div className="t-meta">
              {ev.actor && ev.actor !== ZERO ? (
                <span title={ev.actor}>
                  By {shortAddr(ev.actor)}{" "}
                  <button type="button" className="btn ghost" onClick={() => copyText(ev.actor, onToast)}>
                    Copy
                  </button>{" "}
                </span>
              ) : null}
              <time title={ev.at ? formatTime(ev.at) : undefined}>{timeAgo(ev.at)}</time>
            </div>
            <div className="t-tech">
              <span>Block: {String(ev.blockNumber)}</span>{" "}
              <span>
                Record:{" "}
                {tx ? (
                  <a href={tx} target="_blank" rel="noreferrer">
                    {shortHash(ev.txHash)}
                  </a>
                ) : (
                  ev.txHash
                )}
              </span>
            </div>
            {ev.kind === "remark" && ev.note ? <blockquote>{String(ev.note)}</blockquote> : null}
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

  const deepLink = c ? `${window.location.origin}/check?id=${c.id}` : "";

  return (
    <div className="wrap">
      <header>
        <h1>Check a complaint</h1>
        <p>Look up any complaint by its number. You do not need a wallet.</p>
      </header>

      <form role="search" onSubmit={onSubmit} noValidate>
        <label htmlFor="check-id">Complaint number</label>
        <div>
          <input
            id="check-id"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 1"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-invalid={!!inputError}
            aria-describedby={inputError ? "check-id-err" : undefined}
          />{" "}
          <button type="submit" className="btn primary" disabled={phase === "loading"}>
            Look up
          </button>
        </div>
        {inputError ? (
          <p id="check-id-err" role="alert">
            {inputError}
          </p>
        ) : null}
      </form>

      <div aria-live="polite">
        {phase === "loading" && (
          <div aria-busy="true">
            <div className="skeleton" aria-hidden="true" />
            <div className="skeleton" aria-hidden="true" />
            <div className="skeleton" aria-hidden="true" />
            <p role="status">Looking up the complaint…</p>
          </div>
        )}

        {phase === "invalid" && (
          <div className="banner error" role="alert">
            <p>
              <strong>That is not a complaint number.</strong> Use a whole number from your receipt, such as 1 or
              12.
            </p>
          </div>
        )}

        {phase === "notfound" && (
          <div className="banner privacy" role="status">
            <p>
              <strong>Complaint #{activeId} not found.</strong> Check the number on your receipt and try again.
              Numbers start at 1.
            </p>
          </div>
        )}

        {phase === "error" && (
          <div className="banner error" role="alert">
            <p>
              <strong>Could not load this complaint.</strong> {errorMsg}
            </p>
            <p>
              <button type="button" className="btn secondary" onClick={() => load(activeId)}>
                Retry
              </button>
            </p>
          </div>
        )}
      </div>

      {phase === "ready" && c && (
        <div>
          <section className="slip" aria-label={`Complaint ${c.id}`}>
            <div>
              <p>Complaint number</p>
              <p>
                #{c.id}{" "}
                <button type="button" className="btn ghost" onClick={() => copyText(String(c.id), toast)}>
                  Copy ID
                </button>
              </p>
              <p>
                <span className="chip">{categoryLabel(c.category)}</span>{" "}
                <span className="chip">Sepolia testnet</span>
              </p>
              <p>
                {c.assignee && c.assignee !== ZERO ? `Being handled by ${shortAddr(c.assignee)}` : "Not assigned yet"}{" "}
                · Updated {timeAgo(c.updatedAt)}
              </p>
            </div>
            <span className={`stamp ${STAMP_CLASS[c.status] ?? STAMP_CLASS[0]}`} title={STATUS_HELP[c.status] || undefined}>
              {statusLabel(c.status)}
            </span>
            {c.appealRequested && <span className="stamp is-appeal">Appeal pending</span>}
            <p>
              {STATUS_HELP[c.status]}
              {c.status === 3 && (
                <>
                  {" "}
                  <strong>Closed by office</strong> means staff marked an answered case complete. It does not mean
                  the reporter agreed, it is not a committee decision, and it does not end the option to ask for
                  another look.
                </>
              )}
            </p>
            <p>
              <button type="button" className="btn ghost" onClick={() => copyText(deepLink, toast)}>
                Copy link
              </button>
            </p>
            {localText ? (
              <p>
                <button type="button" className="btn ghost" onClick={exportFile}>
                  Export case file
                </button>
              </p>
            ) : null}
          </section>

          <div>
            <section aria-label="History">
              <div>
                <h2>What has happened</h2>
                <div>
                  <span role="status">
                    {tlState === "loading" ? (
                      <>{catchingUp ? "Waiting for the network to catch up…" : "Refreshing…"}</>
                    ) : syncedAt && tlState === "ok" ? (
                      `Up to date as of ${clock(syncedAt)}`
                    ) : (
                      "Not up to date"
                    )}
                  </span>{" "}
                  <button type="button" className="btn ghost" onClick={refresh} disabled={tlState === "loading"}>
                    Refresh
                  </button>
                </div>
              </div>
              {stale && (
                <div className="banner privacy" role="status">
                  <p>
                    The network is slow. Your change is saved; refresh in a moment.{" "}
                    <button type="button" className="btn ghost" onClick={refresh}>
                      Refresh
                    </button>
                  </p>
                </div>
              )}
              {tlState === "loading" && !timeline && (
                <div aria-hidden="true">
                  <div className="skeleton" aria-hidden="true" />
                  <div className="skeleton" aria-hidden="true" />
                  <div className="skeleton" aria-hidden="true" />
                </div>
              )}
              {tlState === "failed" && (
                <div className="banner privacy" role="status">
                  <p>
                    <strong>Could not load the history.</strong> The current status above is still correct.{" "}
                    <button type="button" className="btn ghost" onClick={refresh}>
                      Retry
                    </button>
                  </p>
                </div>
              )}
              {timeline && timeline.length === 0 && tlState === "ok" && <p>No events found yet.</p>}
              {timeline && timeline.length > 0 && <Journey items={timeline} onToast={toast} />}
              <p>Staff notes and answers are public.</p>
            </section>

            <div>
              <section aria-label="Is this the text I filed?">
                <h2>Is this the text I filed?</h2>
                <div className="proofbox">
                  {proof === "match" && (
                    <>
                      <p>
                        <strong>Match.</strong> This device has text whose fingerprint matches the public record.
                      </p>
                      {localText && <blockquote>{localText}</blockquote>}
                    </>
                  )}
                  {proof === "missing" && (
                    <p>
                      <strong>No text on this device.</strong> The public record keeps only a fingerprint of the
                      text, not the text. Add your case file to check it.
                    </p>
                  )}
                  {proof === "mismatch" && (
                    <p>
                      <strong>Does not match.</strong> The text saved on this device does not match the public
                      record. It may have been changed. You can add your case file to replace it.
                    </p>
                  )}
                </div>
                {proof !== "match" && (
                  <div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/json,.json"
                      hidden
                      aria-label="Case file"
                      onChange={onImportFile}
                    />
                    <div>
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => fileRef.current?.click()}
                        disabled={importBusy}
                      >
                        {importBusy ? "Checking file…" : "Add my case file"}
                      </button>
                    </div>
                    {importMsg && (
                      <div className={importMsg.tone === "error" ? "banner error" : "banner privacy"} role="status">
                        <p>{importMsg.text}</p>
                      </div>
                    )}
                  </div>
                )}
                <dl className="kv">
                  <div>
                    <dt>Fingerprint (Keccak-256)</dt>
                    <dd>
                      <code title={c.contentHash}>{c.contentHash}</code>
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-label="Ask for another look">
                <h2>Ask for another look</h2>
                <p>
                  Only the person who filed this complaint can ask, once the case is Answered or Closed by office.
                  Staff then decide whether to reopen it. Asking does not change the status by itself.
                </p>

                {appeal.state === "waiting" && <p role="status">Waiting for you to confirm…</p>}
                {appeal.state === "recording" && <p role="status">Adding this to the public record…</p>}
                {appeal.state === "done" && (
                  <div className="banner privacy" role="status">
                    <p>
                      <strong>Done.</strong> Staff will see your request on their list.
                    </p>
                  </div>
                )}
                {appeal.state === "rejected" && (
                  <div className="banner privacy" role="status">
                    <p>
                      <strong>You cancelled the request.</strong> Nothing was recorded.
                    </p>
                  </div>
                )}
                {appeal.state === "failed" && (
                  <div className="banner error" role="alert">
                    <p>
                      <strong>Could not send the request.</strong> {appeal.message}
                    </p>
                  </div>
                )}

                {appealReason === "signin" ? (
                  <div>
                    <p>Sign in to continue</p>
                    <GoogleButton />
                  </div>
                ) : appealReason ? (
                  <>
                    <p role="status">{appealReason}</p>
                    <div>
                      <button type="button" className="btn secondary" disabled>
                        Ask for another look
                      </button>
                    </div>
                  </>
                ) : (
                  appeal.state !== "done" && (
                    <div>
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => setConfirmOpen(true)}
                        disabled={appealBusy}
                      >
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
        <p>
          Enter the complaint number from your receipt. Need to file one? <Link to="/report">Report a problem</Link>.
        </p>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Ask for another look?"
        body={
          <>
            <p>This will be added to the public record.</p>
            <p>Staff will see your request and decide whether to reopen the case.</p>
          </>
        }
        confirmLabel="Add to public record"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={sendAppeal}
      />
    </div>
  );
}
