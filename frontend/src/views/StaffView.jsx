import { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  AGING_HOURS,
  CATEGORY_LABELS,
  STATUS_LABELS,
  ageHours,
  ageLabel,
  categoryLabel,
  configError,
  getReadContract,
  loadAllComplaints,
  shortAddr,
  statusLabel,
} from "../lib/contract.js";
import { useWallet } from "../lib/wallet.jsx";
import { useToast } from "../lib/toast.jsx";
import { Link } from "../lib/router.jsx";
import SignInPanel from "../components/SignInPanel.jsx";
import { CopyButton, Empty, Notice, Skeleton } from "../lib/ui.jsx";
import CaseDrawer from "./staff/CaseDrawer.jsx";

const PAGE_SIZE = 20;
const isZero = (a) => !a || a === ethers.ZeroAddress;
const isOpen = (c) => c.status === 0 || c.status === 1;
const isOverdue = (c) => isOpen(c) && ageHours(c.createdAt) >= AGING_HOURS;

const STAMP_BY_STATUS = ["is-received", "is-looking", "is-answered", "is-closed"];

function csvCell(v) {
  let s = String(v ?? "");
  // Stop spreadsheets from treating a cell as a formula.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(list) {
  const head = ["number", "topic", "status", "handled_by", "waiting_hours", "appeal_waiting"];
  const lines = [head.join(",")];
  for (const c of list) {
    lines.push(
      [c.id, categoryLabel(c.category), statusLabel(c.status), isZero(c.assignee) ? "Unassigned" : c.assignee, ageHours(c.createdAt), c.appealRequested ? "yes" : "no"]
        .map(csvCell)
        .join(",")
    );
  }
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bms-samadhan-complaints.csv";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1000);
}

function StatusStamp({ status }) {
  return <span className={`stamp ${STAMP_BY_STATUS[status] || "is-received"}`}>{statusLabel(status)}</span>;
}

function Handler({ c, me }) {
  if (isZero(c.assignee)) return <span>Unassigned</span>;
  const mine = me && c.assignee.toLowerCase() === me.toLowerCase();
  return (
    <span title={c.assignee}>
      <code>{shortAddr(c.assignee)}</code>
      {mine ? " (you)" : ""}
    </span>
  );
}

function Waiting({ c }) {
  return (
    <span>
      <span>{ageLabel(c.createdAt)}</span>
      {isOverdue(c) ? <span className="chip">Over {AGING_HOURS}h</span> : null}
    </span>
  );
}

function AppealFlag() {
  return <span className="stamp is-appeal">Appeal pending</span>;
}

export default function StaffView() {
  const wallet = useWallet();
  const toast = useToast();
  const me = wallet.account;
  const staff = !!me && wallet.isStaff;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState("all");
  const [fTopic, setFTopic] = useState("all");
  const [fWho, setFWho] = useState("anyone");
  const [fAppeal, setFAppeal] = useState(false);
  const [fOver, setFOver] = useState(false);
  const [welcomeOff, setWelcomeOff] = useState(false);

  // O(n) scan: one getComplaint call per complaint. Fine at demo scale (a few hundred cases);
  // a real deployment would need an indexer or paged reads.
  const load = useCallback(async () => {
    setError(null);
    const cfg = configError();
    if (cfg) {
      setError(cfg);
      return;
    }
    setLoading(true);
    try {
      const { items } = await loadAllComplaints(getReadContract());
      setRows(items);
      setLoaded(true);
    } catch {
      setError("Could not read the complaints from the network.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (staff) load();
  }, [staff, load]);

  const kpi = useMemo(() => {
    const k = { received: 0, looking: 0, answered: 0, over: 0, appeals: 0 };
    for (const c of rows) {
      if (c.status === 0) k.received += 1;
      if (c.status === 1) k.looking += 1;
      if (c.status === 2) k.answered += 1;
      if (isOverdue(c)) k.over += 1;
      if (c.appealRequested) k.appeals += 1;
    }
    return k;
  }, [rows]);

  const oldestReceived = useMemo(() => {
    const rec = rows.filter((c) => c.status === 0).sort((a, b) => a.createdAt - b.createdAt);
    return rec.length ? rec[0] : null;
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().replace(/^#/, "");
    const mine = me ? me.toLowerCase() : "";
    return rows.filter((c) => {
      if (term && !String(c.id).includes(term)) return false;
      if (fStatus !== "all" && c.status !== Number(fStatus)) return false;
      if (fTopic !== "all" && c.category !== Number(fTopic)) return false;
      if (fWho === "me" && c.assignee.toLowerCase() !== mine) return false;
      if (fWho === "none" && !isZero(c.assignee)) return false;
      if (fAppeal && !c.appealRequested) return false;
      if (fOver && !isOverdue(c)) return false;
      return true;
    });
  }, [rows, q, fStatus, fTopic, fWho, fAppeal, fOver, me]);

  const filtersOn = q || fStatus !== "all" || fTopic !== "all" || fWho !== "anyone" || fAppeal || fOver;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const start = (cur - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const selected = selectedId ? rows.find((c) => c.id === selectedId) : null;

  const attention = kpi.over + kpi.appeals;

  function clearFilters() {
    setQ("");
    setFStatus("all");
    setFTopic("all");
    setFWho("anyone");
    setFAppeal(false);
    setFOver(false);
    setPage(1);
  }

  // Filter setters reset to page 1.
  const f = (setter) => (v) => {
    setter(v);
    setPage(1);
  };

  function kpiFilter(kind) {
    clearFilters();
    if (kind === "received") setFStatus("0");
    if (kind === "looking") setFStatus("1");
    if (kind === "answered") setFStatus("2");
    if (kind === "over") setFOver(true);
    if (kind === "appeals") setFAppeal(true);
  }

  function select(id) {
    setSelectedId(id);
  }

  function rowKey(e, id) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(id);
    }
  }

  const header = (
    <header className="band-navy">
      <div>
        <h1>Staff workspace</h1>
        <p>Look at complaints, write answers and keep a public record of what was done.</p>
      </div>
      <div>
        {me ? (
          <>
            <span>Signed in as</span>
            <code title={me}>{shortAddr(me)}</code>
          </>
        ) : null}
        <button type="button" className="btn secondary" onClick={() => downloadCsv(filtered)} disabled={!filtered.length}>
          Download list (CSV)
        </button>
      </div>
    </header>
  );

  // ---- gates ----
  if (!me) {
    return (
      <>
        {header}
        <SignInPanel title="Staff sign-in">
          Staff accounts are granted by an admin. Sign in, then an admin can give your account the Staff role.
        </SignInPanel>
      </>
    );
  }

  if (wallet.rolesLoading) {
    return (
      <>
        {header}
        <div role="status" aria-busy="true">
          <span>Checking your account…</span>
          <Skeleton h={24} w="40%" />
          <Skeleton h={16} w="80%" />
          <Skeleton h={16} w="60%" />
        </div>
      </>
    );
  }

  if (!wallet.isStaff) {
    return (
      <>
        {header}
        <section className="banner" aria-label="Not staff">
          <h2>This account is not staff</h2>
          <code>{me}</code>
          <CopyButton value={me} label="your address" onToast={toast} />
          <p>
            Ask an admin to give this address the Staff role on the Admin page.
            {wallet.isAdmin ? null : " Staff accounts are granted by an admin."}
          </p>
          {wallet.isAdmin ? (
            <Link to="/admin" className="btn primary">
              Open the Admin page
            </Link>
          ) : null}
        </section>
      </>
    );
  }

  // ---- staff workspace ----
  const kpiDefs = [
    { key: "received", label: "Received", n: kpi.received },
    { key: "looking", label: "Being looked at", n: kpi.looking },
    { key: "answered", label: "Answered", n: kpi.answered },
    { key: "over", label: `Waiting over ${AGING_HOURS}h`, n: kpi.over },
    { key: "appeals", label: "Appeals waiting", n: kpi.appeals },
  ];
  const showingFrom = filtered.length ? start + 1 : 0;
  const showingTo = Math.min(start + PAGE_SIZE, filtered.length);

  return (
    <>
      {header}

      {!welcomeOff && loaded && attention > 0 ? (
        <section className="banner" aria-label="Needs attention">
          <p>
            {attention} {attention === 1 ? "case needs" : "cases need"} attention
            {kpi.over > 0 ? ` (${kpi.over} waiting over ${AGING_HOURS}h` : ""}
            {kpi.over > 0 && kpi.appeals > 0 ? ", " : kpi.over > 0 ? ")" : ""}
            {kpi.appeals > 0 ? `${kpi.over > 0 ? "" : " ("}${kpi.appeals} appeals pending)` : ""}.
          </p>
          {oldestReceived ? (
            <button type="button" className="btn primary" onClick={() => select(oldestReceived.id)}>
              Open the oldest (#{oldestReceived.id})
            </button>
          ) : null}
          <button type="button" className="btn ghost" onClick={() => setWelcomeOff(true)}>
            Dismiss
          </button>
        </section>
      ) : null}

      {error ? (
        <Notice
          tone="error"
          title="The list could not be loaded."
          action={
            <button type="button" className="btn secondary" onClick={load} disabled={loading}>
              Retry
            </button>
          }
        >
          {error}
        </Notice>
      ) : null}

      <section aria-label="Queue summary">
        <div className="kpi-strip">
          {kpiDefs.map((k) => (
            <button
              key={k.key}
              type="button"
              className="kpi"
              onClick={() => kpiFilter(k.key)}
              aria-label={`${k.label}: ${loaded ? k.n : "loading"}. Show these.`}
            >
              <span>{loaded ? k.n : "–"}</span>
              <span>{k.label}</span>
            </button>
          ))}
        </div>
      </section>

      <div>
        <section aria-label="Complaints">
          <div className="filterbar" role="search">
            <div>
              <label htmlFor="f-q">Complaint number</label>
              <input id="f-q" inputMode="numeric" value={q} onChange={(e) => f(setQ)(e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label htmlFor="f-status">Status</label>
              <select id="f-status" value={fStatus} onChange={(e) => f(setFStatus)(e.target.value)}>
                <option value="all">Any status</option>
                {STATUS_LABELS.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-topic">Topic</label>
              <select id="f-topic" value={fTopic} onChange={(e) => f(setFTopic)(e.target.value)}>
                <option value="all">Any topic</option>
                {CATEGORY_LABELS.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-who">Assigned to</label>
              <select id="f-who" value={fWho} onChange={(e) => f(setFWho)(e.target.value)}>
                <option value="anyone">Anyone</option>
                <option value="me">Me</option>
                <option value="none">Unassigned</option>
              </select>
            </div>
            <label>
              <input type="checkbox" checked={fAppeal} onChange={(e) => f(setFAppeal)(e.target.checked)} />
              <span>Appeal waiting only</span>
            </label>
            <label>
              <input type="checkbox" checked={fOver} onChange={(e) => f(setFOver)(e.target.checked)} />
              <span>Waiting over {AGING_HOURS}h only</span>
            </label>
            <button type="button" className="btn ghost" onClick={clearFilters} disabled={!filtersOn}>
              Clear filters
            </button>
          </div>

          <div>
            <p role="status" aria-live="polite">
              {loading && !loaded ? "Loading complaints…" : filtered.length ? `Showing ${showingFrom}–${showingTo} of ${filtered.length}` : ""}
            </p>
            <button type="button" className="btn ghost" onClick={load} disabled={loading}>
              {loading && loaded ? "Refreshing…" : "Refresh"}
            </button>
            <button type="button" className="btn secondary" onClick={() => downloadCsv(filtered)} disabled={!filtered.length}>
              Download list (CSV)
            </button>
          </div>

          {loading && !loaded ? (
            <div aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} h={52} />
              ))}
            </div>
          ) : !loaded ? null : rows.length === 0 ? (
            <Empty icon="check" title="No complaints yet">
              Nothing has been filed. New complaints show up here as soon as they are recorded.
            </Empty>
          ) : filtered.length === 0 ? (
            <Empty icon="search" title="No complaints match these filters">
              Try a different search or clear the filters.
              <br />
              <button type="button" className="btn secondary" onClick={clearFilters}>
                Clear filters
              </button>
            </Empty>
          ) : (
            <>
              <table className="queue-table">
                <caption>Complaints, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Number</th>
                    <th scope="col">Topic</th>
                    <th scope="col">Status</th>
                    <th scope="col">Handled by</th>
                    <th scope="col">Waiting</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => {
                    const on = c.id === selectedId;
                    return (
                      <tr
                        key={c.id}
                        className={on ? "is-selected" : undefined}
                        tabIndex={0}
                        aria-selected={on}
                        onClick={() => select(c.id)}
                        onKeyDown={(e) => rowKey(e, c.id)}
                      >
                        <td>
                          <strong>#{c.id}</strong>
                        </td>
                        <td>{categoryLabel(c.category)}</td>
                        <td>
                          <StatusStamp status={c.status} />
                          {c.appealRequested ? <AppealFlag /> : null}
                        </td>
                        <td>
                          <Handler c={c} me={me} />
                        </td>
                        <td>
                          <Waiting c={c} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <nav className="no-print" aria-label="Pages">
                <button type="button" className="btn secondary" onClick={() => setPage(cur - 1)} disabled={cur <= 1}>
                  Previous
                </button>
                <span aria-live="polite">
                  Page {cur} of {pages}
                </span>
                <button type="button" className="btn secondary" onClick={() => setPage(cur + 1)} disabled={cur >= pages}>
                  Next
                </button>
              </nav>
            </>
          )}
        </section>

        <div className="detail-panel">
          {selected ? (
            <CaseDrawer complaint={selected} wallet={wallet} toast={toast} onChanged={load} onImported={select} />
          ) : (
            <div className="slip" aria-label="Complaint details">
              <h2>Pick a complaint</h2>
              <p>Choose a row to see its history, take it, and write an answer.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
