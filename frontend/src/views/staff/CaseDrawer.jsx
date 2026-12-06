import { useCallback, useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import {
  CHAIN_ID,
  DEPLOY_BLOCK,
  buildTimelineUntil,
  categoryLabel,
  formatTime,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isUserRejection,
  legalNext,
  parseTxError,
  shortAddr,
  statusLabel,
} from "../../lib/contract.js";
import { findLocalText } from "../../lib/demoStorage.js";
import { importCaseFile } from "../../lib/caseFile.js";
import { ConfirmModal, CopyButton, Notice, Skeleton, StatusChip } from "../../lib/ui.jsx";
import Icon from "../../lib/Icon.jsx";

export const NOTE_MAX_BYTES = 500;

export function byteLen(s) {
  return new TextEncoder().encode(s).length;
}

const isZero = (a) => !a || a === ethers.ZeroAddress;

const TONES = { submitted: "navy", status: "green", remark: "navy", assignee: "amber", appeal: "red" };

function timelineText(it) {
  if (it.kind === "submitted") return "Complaint filed";
  if (it.kind === "status") return `Status changed: ${statusLabel(it.oldStatus)} to ${statusLabel(it.newStatus)}`;
  if (it.kind === "remark") return "Public note added";
  if (it.kind === "assignee") return isZero(it.assignee) ? "Assignment removed" : `Handled by ${shortAddr(it.assignee)}`;
  if (it.kind === "appeal") return "Reporter asked for another look";
  return it.label;
}

function countKind(items, kind, newStatus) {
  return items.filter((i) => i.kind === kind && (newStatus === undefined || i.newStatus === newStatus)).length;
}

const ACTION_COPY = {
  start: { title: "Start looking at this", confirm: "Record: start looking at this", to: 1 },
  resolve: { title: "Publish the answer", confirm: "Record the answer", to: 2 },
  close: { title: "Close as complete", confirm: "Close as complete", to: 3 },
  reopen: { title: "Reopen", confirm: "Reopen this complaint", to: 1 },
  note: { title: "Add a public note", confirm: "Record the note", to: null },
  assign: { title: "Change who handles this", confirm: "Record the assignment", to: null },
  unassign: { title: "Remove the assignment", confirm: "Remove assignment", to: null },
};

export default function CaseDrawer({ complaint, wallet, toast, onChanged, onImported }) {
  const c = complaint;
  const id = c.id;
  const me = wallet.account;
  const headingRef = useRef(null);
  const busyRef = useRef(false);
  const itemsRef = useRef([]);
  const remarkDoneRef = useRef(null);

  const [items, setItems] = useState([]);
  const [tlLoading, setTlLoading] = useState(true);
  const [tlError, setTlError] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState(null);
  const [stale, setStale] = useState(false);

  const [answer, setAnswer] = useState("");
  const [noteText, setNoteText] = useState("");
  const [handTo, setHandTo] = useState("");
  const [handErr, setHandErr] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [op, setOp] = useState(null);
  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState(null);
  const [textTick, setTextTick] = useState(0);

  // Reset per-complaint state and move focus to the heading when another complaint is picked.
  useEffect(() => {
    setAnswer("");
    setNoteText("");
    setHandTo("");
    setHandErr(null);
    setOp(null);
    setPending(null);
    setImportMsg(null);
    setItems([]);
    itemsRef.current = [];
    remarkDoneRef.current = null;
    const h = headingRef.current;
    if (h) {
      if (window.innerWidth < 900) h.scrollIntoView({ block: "start", behavior: "smooth" });
      h.focus({ preventScroll: true });
    }
  }, [id]);

  const refreshTimeline = useCallback(
    async (isFresh) => {
      setSyncing(true);
      setTlError(null);
      try {
        const provider = getReadProvider();
        const contract = getReadContract(provider);
        const res = await buildTimelineUntil(contract, provider, id, DEPLOY_BLOCK, isFresh);
        itemsRef.current = res.items;
        setItems(res.items);
        setStale(!res.fresh);
        setSyncedAt(new Date());
      } catch {
        setTlError("Could not read the history from the network.");
      } finally {
        setSyncing(false);
        setTlLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    setTlLoading(true);
    refreshTimeline();
  }, [refreshTimeline]);

  const localText = (void textTick, findLocalText(String(CHAIN_ID), id)?.text) ?? null;
  const nexts = legalNext(c.status);
  const closeBlocked = c.appealRequested;
  const answerTrim = answer.trim();
  const answerBytes = byteLen(answerTrim);
  const answerOver = answerBytes > NOTE_MAX_BYTES;
  const noteTrim = noteText.trim();
  const noteBytes = byteLen(noteTrim);
  const noteOver = noteBytes > NOTE_MAX_BYTES;
  const assignedToMe = !isZero(c.assignee) && me && c.assignee.toLowerCase() === me.toLowerCase();

  async function request(kind, extra = {}) {
    if (busyRef.current) return;
    if (kind === "close" && closeBlocked) {
      setOp({ stage: "rejected", message: "An appeal is waiting. Reopen it or let staff review before closing." });
      return;
    }
    if (kind === "resolve" && (!answerTrim || answerOver)) return;
    if (kind === "note" && (!noteTrim || noteOver)) return;
    if (kind === "assign") {
      const target = (extra.target || "").trim();
      if (!ethers.isAddress(target) || target === ethers.ZeroAddress) {
        setHandErr("Enter a valid colleague address (starts with 0x, 42 characters). The zero address is not allowed.");
        return;
      }
      setHandErr(null);
      try {
        const rc = getReadContract();
        const ok = await rc.hasRole(await rc.STAFF_ROLE(), target);
        if (!ok) {
          setHandErr("That address does not hold the Staff role yet. Ask an admin to add it first.");
          return;
        }
      } catch {
        setHandErr("Could not check that address on the network. Try again.");
        return;
      }
      extra = { target: ethers.getAddress(target) };
    }
    setOp(null);
    setPending({ kind, ...extra });
  }

  function buildSteps(kind, contract, p) {
    if (kind === "start") return [{ label: "Start looking at this", run: () => contract.updateStatus(id, 1) }];
    if (kind === "close") return [{ label: "Close as complete", run: () => contract.closeComplaint(id) }];
    if (kind === "reopen") return [{ label: "Reopen", run: () => contract.reopenComplaint(id) }];
    if (kind === "assign") return [{ label: "Record the assignment", run: () => contract.setAssignee(id, p.target) }];
    if (kind === "unassign") return [{ label: "Remove the assignment", run: () => contract.setAssignee(id, ethers.ZeroAddress) }];
    if (kind === "note")
      return [{ label: "Record the note", run: () => contract.addRemark(id, ethers.keccak256(ethers.toUtf8Bytes(noteTrim)), noteTrim) }];
    // resolve: the answer is recorded first, then the status changes.
    const steps = [];
    const done = remarkDoneRef.current;
    if (!(done && done.id === id && done.text === answerTrim)) {
      steps.push({
        label: "Record the written answer",
        run: () => contract.addRemark(id, ethers.keccak256(ethers.toUtf8Bytes(answerTrim)), answerTrim),
        onDone: () => {
          remarkDoneRef.current = { id, text: answerTrim };
        },
      });
    }
    steps.push({ label: "Mark as answered", run: () => contract.updateStatus(id, 2) });
    return steps;
  }

  async function execute() {
    if (!pending || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const { kind } = pending;
    const copy = ACTION_COPY[kind];
    let completed = 0;
    let total = 1;
    try {
      setOp({ stage: "approval", message: "Waiting for your approval…" });
      const { signer } = await wallet.getSignerInfo();
      const contract = getWriteContract(signer);
      const before = itemsRef.current;
      const steps = buildSteps(kind, contract, pending);
      total = steps.length;
      for (let i = 0; i < steps.length; i += 1) {
        const prefix = total > 1 ? `Step ${i + 1} of ${total}: ${steps[i].label}. ` : "";
        setOp({ stage: "approval", message: `${prefix}Waiting for your approval…` });
        const tx = await steps[i].run();
        setOp({ stage: "recording", message: `${prefix}Recording on the network…` });
        const rc = await tx.wait(1);
        if (rc && Number(rc.status) === 0) throw new Error("Transaction failed.");
        completed += 1;
        steps[i].onDone?.();
      }
      let msg;
      if (kind === "start") msg = `Done: complaint #${id} is now "${statusLabel(1)}".`;
      else if (kind === "resolve") msg = `Done: the answer is public and complaint #${id} is now "${statusLabel(2)}".`;
      else if (kind === "close") msg = `Done: complaint #${id} is now "${statusLabel(3)}".`;
      else if (kind === "reopen") msg = `Done: complaint #${id} is back to "${statusLabel(1)}".`;
      else if (kind === "note") msg = `Done: your public note was added to complaint #${id}.`;
      else if (kind === "assign") msg = `Done: complaint #${id} is now handled by ${shortAddr(pending.target)}.`;
      else msg = `Done: complaint #${id} now has no one assigned.`;
      setOp({ stage: "confirmed", message: msg });
      toast(msg, "status");
      if (kind === "resolve") {
        setAnswer("");
        remarkDoneRef.current = null;
      }
      if (kind === "note") setNoteText("");
      if (kind === "assign") setHandTo("");
      wallet.refreshBalance?.();
      onChanged?.();
      const toStatus = copy.to;
      refreshTimeline((list) => {
        if (kind === "note") return countKind(list, "remark") > countKind(before, "remark");
        if (kind === "assign" || kind === "unassign") return countKind(list, "assignee") > countKind(before, "assignee");
        if (kind === "resolve") return countKind(list, "status", 2) > countKind(before, "status", 2);
        return countKind(list, "status", toStatus) > countKind(before, "status", toStatus);
      });
    } catch (err) {
      const rejected = isUserRejection(err);
      let msg = rejected ? "Nothing was recorded." : parseTxError(err);
      if (completed > 0 && kind === "resolve") {
        msg = rejected
          ? "Your written answer was recorded and is public, but the status was not changed. Press the button again to finish. The answer will not be written twice."
          : `Your written answer was recorded and is public, but the status was not changed. ${parseTxError(err)} Press the button again to finish. The answer will not be written twice.`;
        onChanged?.();
        refreshTimeline();
      } else if (rejected && total > 1) {
        msg = "Nothing was recorded.";
      }
      setOp({ stage: rejected ? "rejected" : "failed", message: msg });
      if (!rejected) toast(msg, "alert");
    } finally {
      busyRef.current = false;
      setBusy(false);
      setPending(null);
    }
  }

  async function runImport(raw) {
    if (importBusy) return;
    setImportBusy(true);
    setImportMsg(null);
    try {
      const res = await importCaseFile(raw, { chainId: String(CHAIN_ID), addressHint: me });
      if (res.id !== id) {
        setImportMsg({ ok: true, text: `Saved the text for complaint #${res.id} in this browser. Open that complaint to read it.` });
        onImported?.(res.id);
      } else {
        setImportMsg({ ok: true, text: "Added. The text matches the fingerprint on the network." });
      }
      setImportText("");
      setTextTick((t) => t + 1);
    } catch (err) {
      setImportMsg({ ok: false, text: err?.message || "Could not read that case file." });
    } finally {
      setImportBusy(false);
    }
  }

  function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => runImport(String(r.result || ""));
    r.onerror = () => setImportMsg({ ok: false, text: "Could not read that file." });
    r.readAsText(f);
  }

  const opTone = { approval: "progress", recording: "progress", confirmed: "success", rejected: "warn", failed: "error" };
  const opTitle = {
    approval: "Waiting for approval",
    recording: "Recording",
    confirmed: "Confirmed",
    rejected: "Nothing was recorded.",
    failed: "That did not work",
  };

  function modalBody() {
    if (!pending) return null;
    const k = pending.kind;
    const text = k === "resolve" ? answerTrim : k === "note" ? noteTrim : null;
    return (
      <>
        <p>
          <strong>This will be public and permanent.</strong> Anyone can read it on the network, and it cannot be edited or deleted.
        </p>
        <ul className="small" style={{ margin: 0, paddingLeft: 20 }}>
          <li>Complaint number: #{id}</li>
          {ACTION_COPY[k].to !== null ? <li>New status: {statusLabel(ACTION_COPY[k].to)}</li> : null}
          {k === "assign" ? <li>Handled by: {pending.target}</li> : null}
          {k === "unassign" ? <li>Handled by: no one (assignment removed)</li> : null}
          <li>
            Acting address: <code className="mono break">{me}</code>
          </li>
        </ul>
        {text ? (
          <div className="journey-note">
            <div className="small muted">{k === "resolve" ? "Written answer (public)" : "Public note"}</div>
            <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</div>
          </div>
        ) : null}
        {k === "resolve" ? (
          <p className="small muted">This takes two steps: first the answer is recorded, then the status changes. You will approve each one.</p>
        ) : null}
        {k === "close" ? (
          <p className="small">
            <strong>Closed by office</strong> means staff marked an answered case administratively complete. It does not mean the reporter agreed. It is not
            a decision by the grievance committee (SGRC), and it is not the end of an appeal.
          </p>
        ) : null}
      </>
    );
  }

  return (
    <aside className="drawer" aria-labelledby="drawer-title" aria-busy={busy}>
      <div className="stack" style={{ gap: 10 }}>
        <h2 className="h2" id="drawer-title" ref={headingRef} tabIndex={-1}>
          Complaint #{id} · {categoryLabel(c.category)}
        </h2>
        <div className="row">
          <StatusChip status={c.status} />
          {c.appealRequested ? (
            <span className="badge badge-warn">
              <Icon name="warning" size={14} />
              Appeal waiting
            </span>
          ) : null}
        </div>
        <div className="row small">
          <span className="muted">Reporter</span>
          <code className="mono" title={c.reporter}>{shortAddr(c.reporter)}</code>
          <CopyButton value={c.reporter} label="reporter address" onToast={toast} />
        </div>
        <div className="row small">
          <span className="muted">Handled by</span>
          {isZero(c.assignee) ? <span>Unassigned</span> : <code className="mono" title={c.assignee}>{assignedToMe ? "You" : shortAddr(c.assignee)}</code>}
        </div>
        <div className="small muted">Filed {formatTime(c.createdAt * 1000)}</div>
      </div>

      <section className="stack" style={{ gap: 8 }} aria-label="What the reporter wrote">
        <h3 className="h4">What was reported</h3>
        {localText ? (
          <div className="journey-note" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{localText}</div>
        ) : (
          <>
            <p className="hint">
              The description text is kept by the reporter, not on the network. This browser does not have it. The fingerprint on the network is{" "}
              <code className="mono">{c.contentHash.slice(0, 12)}…</code>. If the reporter sent you a case file, add it here and it is checked against that fingerprint.
            </p>
            <div className="row">
              <label className="btn btn-sm" style={{ cursor: importBusy ? "default" : "pointer" }}>
                <Icon name="upload" size={16} />
                {importBusy ? "Checking…" : "Add case file"}
                <input type="file" accept="application/json,.json" onChange={onFile} disabled={importBusy} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} />
              </label>
            </div>
            <details className="tech">
              <summary>Or paste the case file text</summary>
              <div className="stack" style={{ marginTop: 10 }}>
                <div className="field">
                  <label htmlFor="case-paste">Case file contents</label>
                  <textarea id="case-paste" className="textarea mono" rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} spellCheck={false} />
                </div>
                <div className="row">
                  <button type="button" className="btn btn-sm" onClick={() => runImport(importText)} disabled={importBusy || !importText.trim()}>
                    Check and add
                  </button>
                </div>
              </div>
            </details>
          </>
        )}
        {importMsg ? (
          <Notice tone={importMsg.ok ? "success" : "error"}>{importMsg.text}</Notice>
        ) : null}
      </section>

      <section className="stack" style={{ gap: 10 }} aria-label="Who handles this">
        <h3 className="h4">Who handles this</h3>
        <div className="row">
          <button type="button" className="btn btn-sm" disabled={busy || assignedToMe} onClick={() => request("assign", { target: me })}>
            Take this
          </button>
          <button type="button" className="btn btn-sm btn-quiet" disabled={busy || isZero(c.assignee)} onClick={() => request("unassign")}>
            Remove assignment
          </button>
        </div>
        <div className="field">
          <label htmlFor="hand-to">Hand to a colleague (their address)</label>
          <input
            id="hand-to"
            className="input mono"
            value={handTo}
            onChange={(e) => {
              setHandTo(e.target.value);
              setHandErr(null);
            }}
            placeholder="0x…"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={handErr ? "true" : undefined}
            aria-describedby={handErr ? "hand-err" : undefined}
          />
          {handErr ? (
            <span className="field-error" id="hand-err" role="alert">
              {handErr}
            </span>
          ) : null}
        </div>
        <div className="row">
          <button type="button" className="btn btn-sm" disabled={busy || !handTo.trim()} onClick={() => request("assign", { target: handTo })}>
            Hand to a colleague
          </button>
        </div>
        <p className="hint">The assignment is recorded on the network with your address. The colleague must already have the Staff role.</p>
      </section>

      <section className="stack" style={{ gap: 12 }} aria-label="Actions">
        <h3 className="h4">What you can do</h3>
        {c.appealRequested ? (
          <Notice tone="warn" title="An appeal is waiting.">
            Reopen it or let staff review before closing.
          </Notice>
        ) : null}
        {nexts.length === 0 ? <p className="muted">No further actions.</p> : null}
        <div className="row">
          {nexts.map((n) => {
            if (n.via === "update" && n.to === 1)
              return (
                <button key="start" type="button" className="btn btn-primary" disabled={busy} onClick={() => request("start")}>
                  Start looking at this
                </button>
              );
            if (n.via === "reopen")
              return (
                <button key="reopen" type="button" className="btn" disabled={busy} onClick={() => request("reopen")}>
                  Reopen
                </button>
              );
            if (n.via === "close")
              return (
                <button key="close" type="button" className="btn btn-navy" disabled={busy || closeBlocked} aria-describedby={closeBlocked ? "close-why" : undefined} onClick={() => request("close")}>
                  Close as complete
                </button>
              );
            return null;
          })}
        </div>
        {closeBlocked && nexts.some((n) => n.via === "close") ? (
          <p className="hint" id="close-why">An appeal is waiting. Reopen it or let staff review before closing.</p>
        ) : null}

        {nexts.some((n) => n.via === "update" && n.to === 2) ? (
          <div className="stack" style={{ gap: 8 }}>
            <div className="field">
              <label htmlFor="answer">Written answer (public)</label>
              <textarea
                id="answer"
                className="textarea"
                rows={5}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                aria-describedby="answer-help answer-count"
                aria-invalid={answerOver ? "true" : undefined}
              />
              <span className={`counter${answerOver ? " over" : ""}`} id="answer-count">
                {answerBytes} / {NOTE_MAX_BYTES} bytes
              </span>
              <span className="hint" id="answer-help">
                This answer is public and permanent. Anyone can read it, and it cannot be edited or deleted. Do not include names or contact details.
              </span>
            </div>
            <div className="row">
              <button type="button" className="btn btn-primary" disabled={busy || !answerTrim || answerOver} onClick={() => request("resolve")}>
                Write the answer
              </button>
            </div>
          </div>
        ) : null}

        <div className="stack" style={{ gap: 8 }}>
          <div className="field">
            <label htmlFor="pub-note">Add a public note</label>
            <textarea
              id="pub-note"
              className="textarea"
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              aria-describedby="note-help note-count"
              aria-invalid={noteOver ? "true" : undefined}
            />
            <span className={`counter${noteOver ? " over" : ""}`} id="note-count">
              {noteBytes} / {NOTE_MAX_BYTES} bytes
            </span>
            <span className="hint" id="note-help">
              Notes are public and permanent. This adds a note without changing the status.
            </span>
          </div>
          <div className="row">
            <button type="button" className="btn btn-sm" disabled={busy || !noteTrim || noteOver} onClick={() => request("note")}>
              Add a public note
            </button>
          </div>
        </div>

        {op ? (
          <Notice tone={opTone[op.stage]} title={opTitle[op.stage]}>
            {op.message === opTitle[op.stage] ? null : op.message}
          </Notice>
        ) : null}
      </section>

      <section className="stack" style={{ gap: 10 }} aria-label="History">
        <div className="spread">
          <h3 className="h4">History</h3>
          <span className="sync" role="status">
            {syncing ? (
              <>
                <span className="spin" aria-hidden="true" />
                Refreshing…
              </>
            ) : syncedAt ? (
              `Up to date as of ${syncedAt.toLocaleTimeString("en-IN", { hour12: false })}`
            ) : null}
          </span>
        </div>
        {stale && !syncing ? (
          <Notice tone="warn">The newest change has not shown up in the history yet. The network can lag by a few seconds.</Notice>
        ) : null}
        {tlError ? (
          <Notice
            tone="error"
            action={
              <button type="button" className="btn btn-sm" onClick={() => refreshTimeline()}>
                Retry
              </button>
            }
          >
            {tlError}
          </Notice>
        ) : null}
        {tlLoading && !items.length ? (
          <div className="stack" style={{ gap: 8 }}>
            <Skeleton h={18} w="70%" />
            <Skeleton h={18} w="55%" />
          </div>
        ) : (
          <ol className="journey">
            {items.map((it) => (
              <li className="journey-item" key={`${it.blockNumber}-${it.logIndex}-${it.kind}`}>
                <span className="journey-dot" data-tone={TONES[it.kind] || "navy"} aria-hidden="true" />
                <span className="journey-text">{timelineText(it)}</span>
                <span className="journey-time">
                  {formatTime(it.at)}
                  {it.actor ? ` · ${shortAddr(it.actor)}` : ""}
                </span>
                {it.kind === "remark" && it.note ? <div className="journey-note" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{it.note}</div> : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <ConfirmModal
        open={!!pending}
        title={pending ? `${ACTION_COPY[pending.kind].title}: complaint #${id}` : ""}
        body={modalBody()}
        confirmLabel={pending ? ACTION_COPY[pending.kind].confirm : undefined}
        danger={false}
        busy={busy}
        onCancel={() => !busy && setPending(null)}
        onConfirm={execute}
      />
    </aside>
  );
}
