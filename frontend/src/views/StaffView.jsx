import { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  CATEGORY_NAMES,
  CHAIN_ID,
  DEFAULT_ADMIN_ROLE,
  STATUS_NAMES,
  categoryName,
  configError,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isStaffAccount,
  isUserRejection,
  legalNext,
  normalizeComplaint,
  parseTxError,
  shortAddr,
  statusName,
} from "../lib/contract.js";
import { getActiveSignerInfo } from "../lib/activeSigner.js";
import { findLocalText, hashText } from "../lib/demoStorage.js";
import { importCaseFile } from "../lib/caseFile.js";
import { ConfirmModal, CopyButton, StatusChip } from "../lib/ui.jsx";

function byteLen(s) {
  try {
    return new TextEncoder().encode(s).length;
  } catch {
    return s.length;
  }
}

export default function StaffView({ account, chainId, onToast }) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [isStaff, setIsStaff] = useState(null);
  const [isAdmin, setIsAdmin] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState("all");
  const [fCat, setFCat] = useState("all");
  const [fAppealed, setFAppealed] = useState("all");
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState("");
  const [assignee, setAssignee] = useState("");
  const [busy, setBusy] = useState(false);
  const [txState, setTxState] = useState(null); // { stage, message }
  const [pendingAction, setPendingAction] = useState(null); // { kind, to, via, title, detail }
  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState(null);
  const [importedById, setImportedById] = useState({});

  const load = useCallback(async () => {
    setError(null);
    const cfg = configError();
    if (cfg) {
      setError(cfg);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const provider = getReadProvider();
      const contract = getReadContract(provider);
      const total = Number(await contract.totalComplaints());
      const out = [];
      for (let i = 1; i <= total; i++) {
        try {
          out.push(normalizeComplaint(await contract.getComplaint(i)));
        } catch {
          /* skip unreadable */
        }
      }
      out.sort((a, b) => b.id - a.id);
      setRows(out);
      if (account) {
        try {
          setIsStaff(await isStaffAccount(contract, account));
        } catch {
          setIsStaff(null);
        }
        try {
          setIsAdmin(await contract.hasRole(DEFAULT_ADMIN_ROLE, account));
        } catch {
          setIsAdmin(null);
        }
      } else {
        setIsStaff(null);
        setIsAdmin(null);
      }
    } catch {
      setError("Could not reach Sepolia. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    load();
  }, [load]);

  const kpis = useMemo(() => {
    const byStatus = [0, 0, 0, 0];
    const now = Date.now() / 1000;
    let aging = 0;
    const resHours = [];
    for (const r of rows) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      if ((r.status === 0 || r.status === 1) && now - r.createdAt > 48 * 3600) aging += 1;
      if (r.status === 2 || r.status === 3) {
        const h = (r.updatedAt - r.createdAt) / 3600;
        if (h >= 0 && Number.isFinite(h)) resHours.push(h);
      }
    }
    const avg = resHours.length ? resHours.reduce((a, b) => a + b, 0) / resHours.length : null;
    return { byStatus, aging, avg, total: rows.length };
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (fStatus !== "all" && r.status !== Number(fStatus)) return false;
        if (fCat !== "all" && r.category !== Number(fCat)) return false;
        if (fAppealed === "yes" && !r.appealRequested) return false;
        if (fAppealed === "no" && r.appealRequested) return false;
        if (q.trim()) {
          const s = q.trim().toLowerCase();
          if (!String(r.id).includes(s) && !r.reporter.toLowerCase().includes(s)) return false;
        }
        return true;
      }),
    [rows, q, fStatus, fCat, fAppealed]
  );

  const sel = selected ? rows.find((r) => r.id === selected) : null;
  const wrongNetwork = chainId !== null && chainId !== BigInt(CHAIN_ID);
  const selLocal = sel ? findLocalText(String(CHAIN_ID), sel.id)?.text : null;
  const selText = selLocal ?? (sel ? importedById[sel.id] : null) ?? null;
  const nexts = sel ? legalNext(sel.status) : [];
  const closeBlocked = !!sel?.appealRequested;

  function requestAction(kind, extra = {}) {
    if (!sel || busy) return;
    if (!isStaff) {
      const msg = "Only staff can change status.";
      setTxState({ stage: "rejected", message: msg });
      onToast(msg, "alert");
      return;
    }
    if (wrongNetwork) {
      onToast("Switch to Sepolia to submit or update.", "alert");
      return;
    }
    if ((kind === "resolve" || kind === "close") && !note.trim()) {
      setTxState({ stage: "rejected", message: "A staff remark is required to resolve or close. Write the note first — it is recorded on-chain." });
      return;
    }
    if (kind === "close" && sel.appealRequested) {
      setTxState({ stage: "rejected", message: "Appeal pending — reopen or address it before closing." });
      return;
    }
    if (note.trim() && byteLen(note.trim()) > 500) {
      setTxState({ stage: "rejected", message: "Transaction failed. The staff note is longer than 500 bytes." });
      return;
    }
    const titles = {
      review: `Start review of complaint #${sel.id}?`,
      resolve: `Mark complaint #${sel.id} resolved?`,
      close: `Close complaint #${sel.id}?`,
      reopen: `Reopen complaint #${sel.id} to UnderReview?`,
      assign: `Set assignee for complaint #${sel.id}?`,
      remark: `Add a staff remark to complaint #${sel.id}?`,
    };
    setPendingAction({ kind, ...extra, title: titles[kind] || "Confirm staff action" });
  }

  async function runWrite(fn, successMsg) {
    setBusy(true);
    setTxState({ stage: "pending", message: "Waiting for confirmation…" });
    try {
      const { signer, chainId: netId } = await getActiveSignerInfo();
      if (netId !== BigInt(CHAIN_ID)) throw new Error("Switch to Sepolia to submit or update.");
      const contract = getWriteContract(signer);
      const res = await fn(contract);
      const rc = res?.rc ?? (await res.wait(1));
      if (rc && (rc.status === 0 || rc.status === 0n)) throw new Error("Transaction failed.");
      setTxState({ stage: "confirmed", message: `Confirmed on-chain. ${successMsg}` });
      onToast(`Confirmed on-chain. ${successMsg}`, "status");
      setNote("");
      await load();
    } catch (err) {
      const msg = isUserRejection(err) ? "You rejected the request." : parseTxError(err);
      setTxState({ stage: msg === "Transaction failed." ? "rejected" : msg.startsWith("Transaction failed") ? "rejected" : "rejected", message: msg });
      onToast(msg, "alert");
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  }

  async function confirmPending() {
    if (!pendingAction || !sel) return;
    const k = pendingAction.kind;
    const trimmed = note.trim();
    if (k === "review") {
      await runWrite(async (c) => c.updateStatus(sel.id, 1), `Complaint #${sel.id} is now UnderReview.`);
    } else if (k === "resolve") {
      await runWrite(async (c) => {
        const noteHash = hashText(trimmed);
        const tx1 = await c.addRemark(sel.id, noteHash, trimmed);
        const rc1 = await tx1.wait(1);
        if (rc1 && (rc1.status === 0 || rc1.status === 0n)) throw new Error("Transaction failed.");
        return c.updateStatus(sel.id, 2);
      }, `Complaint #${sel.id} is now Resolved.`);
    } else if (k === "close") {
      if (sel.appealRequested) {
        setTxState({ stage: "rejected", message: "Appeal pending — reopen or address it before closing." });
        setPendingAction(null);
        setBusy(false);
        return;
      }
      await runWrite(async (c) => {
        if (trimmed) {
          const tx1 = await c.addRemark(sel.id, hashText(trimmed), trimmed);
          const rc1 = await tx1.wait(1);
          if (rc1 && (rc1.status === 0 || rc1.status === 0n)) throw new Error("Transaction failed.");
        }
        return c.closeComplaint(sel.id);
      }, `Complaint #${sel.id} is now Closed.`);
    } else if (k === "reopen") {
      await runWrite(async (c) => c.reopenComplaint(sel.id), `Complaint #${sel.id} is now UnderReview.`);
    } else if (k === "assign") {
      const target = (pendingAction.assignee ?? assignee).trim();
      await runWrite(async (c) => c.setAssignee(sel.id, target), `Assignee for #${sel.id} set to ${shortAddr(target)}.`);
      setAssignee("");
    } else if (k === "remark") {
      await runWrite(async (c) => {
        const tx = await c.addRemark(sel.id, hashText(trimmed), trimmed);
        return tx;
      }, `Remark recorded on complaint #${sel.id}.`);
    }
  }

  function selfAssign() {
    if (!account) {
      onToast("Connect a staff wallet first.", "alert");
      return;
    }
    setAssignee(account);
    requestAction("assign", { assignee: account });
  }

  async function runImport(raw) {
    if (importBusy) return;
    setImportMsg(null);
    setImportBusy(true);
    try {
      const res = await importCaseFile(raw, { chainId: String(CHAIN_ID), addressHint: account });
      setImportedById((m) => ({ ...m, [res.id]: res.text }));
      setImportText("");
      setImportMsg({ ok: true, text: `Imported case #${res.id}: text verified against the on-chain fingerprint and saved in this browser.` });
      onToast(`Imported case #${res.id}. Text verified against the on-chain fingerprint.`, "status");
      await load();
      setSelected(res.id);
    } catch (err) {
      const msg = err?.message || "Import failed: unrecognized case file.";
      setImportMsg({ ok: false, text: msg });
      onToast(msg, "alert");
    } finally {
      setImportBusy(false);
    }
  }

  function onImportFile(e) {
    const f = e.target?.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runImport(String(reader.result || ""));
    reader.onerror = () => {
      setImportMsg({ ok: false, text: "Import failed: could not read the file." });
    };
    reader.readAsText(f);
    e.target.value = "";
  }

  return (
    <div className="view">
      <h1 className="page-title">Staff dashboard</h1>
      {!account && (
        <p className="banner stale" role="note">
          Read-only — connect a staff wallet to take action. Only staff can change status. Tracking and lists work
          without a wallet.
        </p>
      )}
      {account && isStaff === false && (
        <p className="banner error" role="note">
          {shortAddr(account)} is not a staff account, so actions are disabled. If you are staff, switch to your
          staff wallet. Writes are also enforced by the contract, not just hidden. Only staff can change status.
        </p>
      )}
      {account && isAdmin === true && isStaff !== true && (
        <p className="banner stale" role="note">
          You are an Admin, not Staff. Grant yourself STAFF_ROLE on the Admin tab to triage. Separation of duties
          is intentional.
        </p>
      )}
      {wrongNetwork && account && (
        <p className="banner error" role="alert">
          Switch to Sepolia to submit or update. Writes are disabled until you switch.
        </p>
      )}
      {error && (
        <p className="banner error" role="alert">
          {error}{" "}
          <button type="button" className="btn secondary sm" onClick={load}>
            Retry
          </button>
        </p>
      )}

      <section className="kpis" aria-label="Case statistics">
        <div className="kpi"><span className="kpi-n">{kpis.total}</span><span className="kpi-l">Total</span></div>
        <div className="kpi"><span className="kpi-n">{kpis.byStatus[0]}</span><span className="kpi-l">Pending</span></div>
        <div className="kpi"><span className="kpi-n">{kpis.byStatus[1]}</span><span className="kpi-l">Under review</span></div>
        <div className="kpi"><span className="kpi-n">{kpis.byStatus[2]}</span><span className="kpi-l">Resolved</span></div>
        <div className="kpi"><span className="kpi-n">{kpis.byStatus[3]}</span><span className="kpi-l">Closed</span></div>
        <div className="kpi"><span className="kpi-n">{kpis.aging}</span><span className="kpi-l">Aging &gt; 48h</span></div>
        <div className="kpi">
          <span className="kpi-n">{kpis.avg == null ? "—" : `${kpis.avg.toFixed(1)}h`}</span>
          <span className="kpi-l">Avg resolution</span>
        </div>
      </section>

      <div className="staff-grid">
        <section className="card staff-list" aria-label="Case list">
          <h2>Cases</h2>
          <div className="filters">
            <input
              type="search"
              placeholder="Search by ID or reporter…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search by ID or reporter"
            />
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {STATUS_NAMES.map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
            <select value={fCat} onChange={(e) => setFCat(e.target.value)} aria-label="Filter by category">
              <option value="all">All categories</option>
              {CATEGORY_NAMES.map((c, i) => (
                <option key={c} value={i}>
                  {c}
                </option>
              ))}
            </select>
            <select value={fAppealed} onChange={(e) => setFAppealed(e.target.value)} aria-label="Filter by appeal">
              <option value="all">All appeals</option>
              <option value="yes">Appealed</option>
              <option value="no">Not appealed</option>
            </select>
          </div>
          {loading ? (
            <div aria-busy="true" aria-label="Loading cases">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skel skel-row" aria-hidden="true" />
              ))}
              <p role="status" className="muted small">
                Reading cases from Sepolia…
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty" role="status">
              <p>No cases match. {rows.length === 0 ? "Nothing has been filed on this deployment yet." : "Try clearing the filters."}</p>
            </div>
          ) : (
            <ul className="case-list">
              {filtered.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={r.id === selected ? "case-row sel" : "case-row"}
                    onClick={() => {
                      setSelected(r.id);
                      setNote("");
                      setAssignee("");
                      setTxState(null);
                      setPendingAction(null);
                    }}
                    aria-pressed={r.id === selected}
                  >
                    <span className="mono">#{r.id}</span> <StatusChip status={r.status} />
                    {r.appealRequested && <span className="badge yes">Appealed</span>}
                    <span className="muted small">
                      {categoryName(r.category)} · {shortAddr(r.reporter)} ·{" "}
                      {new Date(r.createdAt * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card staff-detail" aria-label="Case detail" aria-busy={busy}>
          <h2>Centre — detail</h2>
          {!sel ? (
            <p className="muted">Select a case to review it.</p>
          ) : (
            <>
              <h3 className="mono">
                #{sel.id} <StatusChip status={sel.status} />{" "}
                {sel.appealRequested && <span className="badge yes">Appealed</span>}{" "}
                <CopyButton value={String(sel.id)} label="complaint ID" onToast={onToast} />
              </h3>
              <dl className="def">
                <div><dt>Category</dt><dd>{categoryName(sel.category)}</dd></div>
                <div><dt>Reporter</dt><dd><code className="mono" title={sel.reporter}>{shortAddr(sel.reporter)}</code> <CopyButton value={sel.reporter} label="reporter address" onToast={onToast} /></dd></div>
                <div><dt>Assignee</dt><dd>{sel.assignee && sel.assignee !== ethers.ZeroAddress ? <code className="mono" title={sel.assignee}>{shortAddr(sel.assignee)}</code> : <span className="muted">Unassigned</span>}</dd></div>
                <div><dt>Fingerprint</dt><dd><code className="mono" title={sel.contentHash}>{sel.contentHash.slice(0, 18)}…</code> <CopyButton value={sel.contentHash} label="fingerprint" onToast={onToast} /></dd></div>
                <div><dt>Filed</dt><dd>{new Date(sel.createdAt * 1000).toLocaleString("en-IN")} · updated {new Date(sel.updatedAt * 1000).toLocaleString("en-IN")}</dd></div>
                {selText && (
                  <div><dt>Description (this browser)</dt><dd className="preserve">{selText}</dd></div>
                )}
              </dl>
              <h3>Legal next actions</h3>
              {nexts.length === 0 ? (
                <p className="muted small">No further actions — this case is Closed.</p>
              ) : (
                <ul className="muted small">
                  {nexts.map((n) => (
                    <li key={n.via}>
                      {n.label} ({statusName(sel.status)} → {statusName(n.to)})
                      {n.via === "close" && sel.appealRequested ? " — blocked: Appeal pending — reopen or address it before closing." : ""}
                    </li>
                  ))}
                </ul>
              )}
              {sel.appealRequested && (
                <p className="banner stale" role="status">
                  Appeal pending — reopen or address it before closing. Closing is disabled until the appeal is
                  cleared by reopening.
                </p>
              )}
            </>
          )}
        </section>

        <aside className="card staff-actions" aria-label="Action rail">
          <h2>Right — actions</h2>
          {!sel ? (
            <p className="muted small">Actions appear once a case is selected.</p>
          ) : isStaff !== true ? (
            <p className="muted small">
              {account ? "Only staff can change status." : "Read-only — connect a staff wallet to take action. Only staff can change status."}
            </p>
          ) : (
            <>
              <label htmlFor="staff-note" className="field-label">
                Staff note <span className="muted">(required to resolve or close — recorded on-chain, ≤500 bytes)</span>
              </label>
              <textarea
                id="staff-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reasoned disposal note, visible to the student…"
              />
              <p className="muted small">{byteLen(note.trim() || "")}/500 bytes</p>
              <div className="action-bar col">
                {nexts.map((n) =>
                  n.via === "close" ? (
                    <button
                      key={n.via}
                      type="button"
                      className="btn primary"
                      disabled={busy || wrongNetwork || closeBlocked}
                      title={closeBlocked ? "Appeal pending — reopen or address it before closing." : undefined}
                      onClick={() => requestAction("close")}
                      aria-busy={busy}
                    >
                      Close complaint
                    </button>
                  ) : n.via === "reopen" ? (
                    <button key={n.via} type="button" className="btn secondary" disabled={busy || wrongNetwork} onClick={() => requestAction("reopen")} aria-busy={busy}>
                      Reopen → UnderReview
                    </button>
                  ) : (
                    <button key={n.via + n.to} type="button" className="btn primary" disabled={busy || wrongNetwork} onClick={() => requestAction(n.to === 1 ? "review" : "resolve")} aria-busy={busy}>
                      {n.to === 1 ? "Start review" : "Mark resolved"}
                    </button>
                  )
                )}
                <button type="button" className="btn secondary" disabled={busy || wrongNetwork || !note.trim()} onClick={() => requestAction("remark")} aria-busy={busy}>
                  Add remark
                </button>
              </div>
              <label htmlFor="assignee-addr" className="field-label">
                Assignee address
              </label>
              <input
                id="assignee-addr"
                className="mono"
                placeholder="0x… (empty = unassign)"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                spellCheck={false}
              />
              <div className="action-bar">
                <button type="button" className="btn secondary sm" disabled={busy || wrongNetwork} onClick={selfAssign}>
                  Assign to me
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  disabled={busy || wrongNetwork}
                  onClick={() => requestAction("assign", { assignee })}
                >
                  Assign address
                </button>
              </div>
              <h3>Import case file</h3>
              <p className="muted small">
                Multi-laptop fallback: restores the description text from a <code className="mono">case-&lt;id&gt;.json</code> export.
                Verified against the on-chain fingerprint before saving; never overwrites a different record.
              </p>
              <label htmlFor="import-file" className="field-label">
                Case file (JSON)
              </label>
              <input id="import-file" type="file" accept="application/json,.json" onChange={onImportFile} disabled={importBusy} />
              <label htmlFor="import-paste" className="field-label">
                Or paste file contents
              </label>
              <textarea
                id="import-paste"
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"v": 1, "chainId": 11155111, …}'
                spellCheck={false}
              />
              <div className="action-bar">
                <button
                  type="button"
                  className="btn secondary sm"
                  disabled={importBusy || !importText.trim()}
                  onClick={() => runImport(importText)}
                  aria-busy={importBusy}
                >
                  {importBusy ? "Waiting for confirmation…" : "Validate & import"}
                </button>
              </div>
              {importMsg && (
                <p className={importMsg.ok ? "tx ok" : "tx bad"} role={importMsg.ok ? "status" : "alert"}>
                  {importMsg.text}
                </p>
              )}
            </>
          )}
          {txState && (
            <p
              className={txState.stage === "confirmed" ? "tx ok" : txState.stage === "pending" ? "tx pend" : "tx bad"}
              role={txState.stage === "confirmed" || txState.stage === "pending" ? "status" : "alert"}
              aria-busy={txState.stage === "pending"}
            >
              {txState.stage === "pending" ? "Waiting for confirmation… " : txState.stage === "confirmed" ? "Confirmed on-chain. " : "Transaction failed. "}
              {txState.message}
            </p>
          )}
        </aside>
      </div>

      <ConfirmModal
        open={!!pendingAction}
        title={pendingAction?.title || "Confirm"}
        busy={busy}
        danger={pendingAction?.kind === "close"}
        confirmLabel={
          pendingAction?.kind === "review"
            ? "Confirm — start review"
            : pendingAction?.kind === "resolve"
              ? "Confirm — resolve with note"
              : pendingAction?.kind === "close"
                ? "Confirm — close"
                : pendingAction?.kind === "reopen"
                  ? "Confirm — reopen"
                  : pendingAction?.kind === "assign"
                    ? "Confirm — set assignee"
                    : "Confirm — add remark"
        }
        onCancel={() => !busy && setPendingAction(null)}
        onConfirm={confirmPending}
        body={
          <div>
            {pendingAction?.kind === "assign" ? (
              <p>
                Set assignee for <strong className="mono">#{sel?.id}</strong> to{" "}
                <code className="mono">{(pendingAction.assignee ?? assignee).trim() || "(unassign)"}</code>? This is a
                staff-only on-chain write on Sepolia.
              </p>
            ) : pendingAction?.kind === "remark" ? (
              <p>
                Record this note on <strong className="mono">#{sel?.id}</strong>? It will be public on-chain:{" "}
                <span className="preserve">“{note.trim().slice(0, 200)}”</span>
              </p>
            ) : (
              <p>
                {pendingAction?.title} The write goes to Sepolia and cannot be undone — the timeline keeps every
                state. {note.trim() ? <>Note to record: <span className="preserve">“{note.trim().slice(0, 200)}”</span></> : null}
              </p>
            )}
          </div>
        }
      />
    </div>
  );
}
