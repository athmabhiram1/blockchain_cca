import { useCallback, useEffect, useState } from "react";
import {
  CHAIN_ID,
  CONTRACT_ADDRESS,
  buildTimeline,
  categoryName,
  configError,
  etherscanAddress,
  etherscanTx,
  formatTime,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isUserRejection,
  normalizeComplaint,
  parseTxError,
  shortHash,
  statusName,
} from "../lib/contract.js";
import { getActiveSignerInfo } from "../lib/activeSigner.js";
import { findLocalText, saveLastId, verifyText } from "../lib/demoStorage.js";
import { buildCaseFile, downloadCaseFile } from "../lib/caseFile.js";
import { Addr, CopyButton, Hash, StatusChip } from "../lib/ui.jsx";

function kindTitle(t) {
  if (t.kind === "submitted") return "Complaint submitted";
  if (t.kind === "status") return `Status: ${statusName(t.oldStatus)} → ${statusName(t.newStatus)}`;
  if (t.kind === "remark") return "Staff remark";
  if (t.kind === "assignee") return "Assignee set";
  if (t.kind === "appeal") return "Appeal requested";
  return t.label || t.kind;
}

export default function TrackView({ initialId, account, chainId, onToast }) {
  const [query, setQuery] = useState(initialId ? String(initialId) : "1");
  const [id, setId] = useState(initialId ? Number(initialId) : 1);
  const [loading, setLoading] = useState(false);
  const [complaint, setComplaint] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [timelineFallback, setTimelineFallback] = useState(false);
  const [localText, setLocalText] = useState(null);
  const [proof, setProof] = useState("missing"); // match | mismatch | missing
  const [error, setError] = useState(null);
  const [blockNo, setBlockNo] = useState(null);
  const [appealBusy, setAppealBusy] = useState(false);

  const load = useCallback(
    async (targetId) => {
      setError(null);
      setComplaint(null);
      setTimeline(null);
      setTimelineFallback(false);
      setLocalText(null);
      setProof("missing");
      if (!Number.isInteger(targetId) || targetId < 1) {
        setError("No complaint found with that ID.");
        return;
      }
      const cfg = configError();
      if (cfg) {
        setError(cfg);
        return;
      }
      setLoading(true);
      try {
        const provider = getReadProvider();
        const contract = getReadContract(provider);
        let c;
        try {
          c = normalizeComplaint(await contract.getComplaint(targetId));
        } catch {
          setError("No complaint found with that ID.");
          setLoading(false);
          return;
        }
        setComplaint(c);
        saveLastId(targetId);
        try {
          setBlockNo(Number(await provider.getBlockNumber()));
        } catch {
          /* ignore */
        }
        const found = findLocalText(String(CHAIN_ID), targetId);
        if (found) {
          setLocalText(found.text);
          setProof(verifyText(found.text, c.contentHash) ? "match" : "mismatch");
        } else {
          setProof("missing");
        }
        try {
          const { DEPLOY_BLOCK } = await import("../lib/contract.js");
          const tl = await buildTimeline(contract, provider, targetId, DEPLOY_BLOCK);
          setTimeline(tl);
        } catch {
          setTimelineFallback(true);
          setTimeline([]);
          onToast("Could not load history — showing current status only.", "status");
        }
        try {
          const url = new URL(window.location.href);
          url.searchParams.set("id", String(targetId));
          window.history.replaceState(null, "", url.toString());
        } catch {
          /* ignore */
        }
      } catch {
        setError("Could not reach Sepolia. Check your connection and retry.");
        onToast("Track failed — network is slow or unreachable.", "alert");
      } finally {
        setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    if (initialId) load(Number(initialId));
    else load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSearch(e) {
    e.preventDefault();
    const n = Number(String(query).trim());
    setId(n);
    load(n);
  }

  async function appeal() {
    if (!complaint || appealBusy) return;
    setAppealBusy(true);
    try {
      const { signer } = await getActiveSignerInfo();
      const contract = getWriteContract(signer);
      onToast("Waiting for confirmation… submitting your appeal.", "status");
      const tx = await contract.requestAppeal(complaint.id);
      const rc = await tx.wait(1);
      if (rc && (rc.status === 0 || rc.status === 0n)) throw new Error("Transaction failed.");
      onToast("Confirmed on-chain. Appeal recorded — staff will review and may reopen the case.", "status");
      await load(complaint.id);
    } catch (err) {
      const msg = isUserRejection(err) ? "You rejected the request." : parseTxError(err);
      onToast(msg, "alert");
    } finally {
      setAppealBusy(false);
    }
  }

  const isReporter =
    complaint && account && complaint.reporter && account.toLowerCase() === complaint.reporter.toLowerCase();
  const appealableStatus = complaint && (complaint.status === 2 || complaint.status === 3);
  const canAppeal = !!complaint && !!appealableStatus && !complaint.appealRequested && !!isReporter;
  const appealReason = !complaint
    ? null
    : complaint.appealRequested
      ? "An appeal is already pending — staff will reopen or address it before closing."
      : !appealableStatus
        ? "Appeals are only available while the case is Resolved or Closed."
        : !account
          ? "Connect the reporter wallet to appeal."
          : !isReporter
            ? "Only the reporter can appeal this complaint."
            : null;

  function exportFile() {
    if (!complaint) return;
    downloadCaseFile(
      buildCaseFile({
        id: complaint.id,
        category: complaint.category,
        text: localText ?? "",
        contentHash: complaint.contentHash,
        createdAt: complaint.createdAt,
      }),
      onToast
    );
  }

  return (
    <div className="view">
      <nav aria-label="Breadcrumb" className="crumbs">
        <span>Home</span> › <span>Track</span>
        {id ? (
          <>
            {" "}
            › <span>#{id}</span>
          </>
        ) : null}
      </nav>
      <h1 className="page-title">Track a complaint</h1>
      <p className="muted">No wallet detected — you can still track a complaint by ID.</p>

      <form className="card search-row" onSubmit={onSearch} role="search">
        <label htmlFor="track-id" className="field-label">
          Complaint ID
        </label>
        <div className="search-inputs">
          <input id="track-id" inputMode="numeric" placeholder="e.g. 1" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" className="btn primary" disabled={loading} aria-busy={loading}>
            {loading ? "Waiting for confirmation…" : "Look up"}
          </button>
        </div>
      </form>

      {loading && (
        <div className="card" aria-busy="true" aria-label="Loading complaint">
          <div className="skel skel-title" aria-hidden="true" />
          <div className="skel skel-line" aria-hidden="true" />
          <div className="skel skel-line" aria-hidden="true" />
          <div className="skel skel-line short" aria-hidden="true" />
          <p role="status" className="muted small">
            Reading from Sepolia…
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="card empty" role="alert">
          <h2>Not found</h2>
          <p>{error}</p>
          <p className="muted small">
            Check the ID or <a href="?id=1">open complaint #1</a>.
          </p>
        </div>
      )}

      {complaint && !loading && (
        <>
          <section className="card case-head" aria-label={`Complaint ${complaint.id}`}>
            <div className="case-title-row">
              <h2 className="mono">
                #{complaint.id} <span className="chip cat">{categoryName(complaint.category)}</span>{" "}
                <StatusChip status={complaint.status} />
                {complaint.appealRequested && <span className="chip st-review">Appeal pending</span>}
              </h2>{" "}
              <CopyButton value={String(complaint.id)} label="complaint ID" onToast={onToast} />
            </div>
            <dl className="def">
              <div>
                <dt>Filed by (reporter)</dt>
                <dd>
                  <Addr value={complaint.reporter} onToast={onToast} />{" "}
                  <a href={etherscanAddress(complaint.reporter)} target="_blank" rel="noreferrer" className="small">
                    Etherscan ↗
                  </a>
                </dd>
              </div>
              <div>
                <dt>Assignee</dt>
                <dd>
                  {complaint.assignee && complaint.assignee !== "0x0000000000000000000000000000000000000000" ? (
                    <>
                      <Addr value={complaint.assignee} onToast={onToast} />{" "}
                      <a href={etherscanAddress(complaint.assignee)} target="_blank" rel="noreferrer" className="small">
                        Etherscan ↗
                      </a>
                    </>
                  ) : (
                    <span className="muted">Unassigned</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Filed</dt>
                <dd>
                  {formatTime(new Date(Number(complaint.createdAt) * 1000))} · updated{" "}
                  {formatTime(new Date(Number(complaint.updatedAt) * 1000))}
                </dd>
              </div>
              <div>
                <dt>On-chain fingerprint</dt>
                <dd>
                  <Hash value={complaint.contentHash} onToast={onToast} />
                </dd>
              </div>
            </dl>
            <div className="desc-box">
              <h3>Description</h3>
              {localText ? (
                <>
                  <p className="preserve">{localText}</p>
                  <p className={proof === "match" ? "verify ok" : "verify bad"} role="status">
                    {proof === "match"
                      ? "Proof: match — this text reproduces the on-chain hash."
                      : "Proof: mismatch — this text does NOT match the on-chain hash."}
                  </p>
                </>
              ) : (
                <p className="muted" role="status">
                  Proof: missing — description only exists on the device that filed it (this browser). On other
                  devices you&apos;ll see the verified fingerprint + status above. Recomputed hash unavailable
                  without the original text.
                </p>
              )}
            </div>
            {blockNo != null && <p className="muted small">Data as of block {blockNo}.</p>}
            <div className="action-bar">
              {canAppeal ? (
                <>
                  <button type="button" className="btn primary" onClick={appeal} disabled={appealBusy} aria-busy={appealBusy}>
                    {appealBusy ? "Waiting for confirmation…" : "Appeal this resolution"}
                  </button>
                  <span className="muted small">Only the reporter can appeal, while the case is Resolved or Closed.</span>
                </>
              ) : (
                <>
                  <button type="button" className="btn primary" disabled={true} title={appealReason || "Appeal unavailable"}>
                    Appeal this resolution
                  </button>
                  {appealReason && <span className="muted small">{appealReason}</span>}
                </>
              )}
            </div>
          </section>

          <section className="card" aria-label="Audit timeline">
            <h2>Audit timeline</h2>
            {timelineFallback && (
              <p className="banner stale" role="status">
                Could not load history — showing current status only.{" "}
                <button type="button" className="btn secondary sm" onClick={() => load(complaint.id)}>
                  Retry live data
                </button>
              </p>
            )}
            {timeline === null && !timelineFallback ? (
              <div aria-busy="true">
                <div className="skel skel-line" aria-hidden="true" />
                <div className="skel skel-line" aria-hidden="true" />
                <p role="status" className="muted small">
                  Loading history…
                </p>
              </div>
            ) : timeline.length === 0 && !timelineFallback ? (
              <p className="muted">No events found yet.</p>
            ) : (
              <ol className="timeline">
                {timeline.map((t, i) => (
                  <li key={i} className="tl-item">
                    <span className="tl-dot" aria-hidden="true" />
                    <div className="tl-body">
                      <p className="tl-title">
                        {kindTitle(t)}{" "}
                        {t.kind === "status" && (
                          <>
                            <StatusChip status={t.newStatus} />
                          </>
                        )}
                        {t.kind === "submitted" && <StatusChip status={0} />}
                      </p>
                      <p className="tl-meta">
                        {t.actor && t.actor !== "0x0000000000000000000000000000000000000000" && (
                          <>
                            actor <Addr value={t.actor} onToast={onToast} /> ·{" "}
                          </>
                        )}
                        {t.kind === "assignee" && t.assignee && (
                          <>
                            assignee <Addr value={t.assignee} onToast={onToast} /> ·{" "}
                          </>
                        )}
                        <time dateTime={t.at ? t.at.toISOString() : undefined}>
                          {t.at ? formatTime(t.at) : "time unavailable"}
                        </time>{" "}
                        · Block <span className="mono">{t.blockNumber}</span> ·{" "}
                        <a href={etherscanTx(t.txHash)} target="_blank" rel="noreferrer">
                          tx {shortHash(t.txHash)} ↗
                        </a>{" "}
                        <CopyButton value={t.txHash} label="transaction hash" onToast={onToast} />
                      </p>
                      {t.kind === "remark" && t.note && <p className="tl-note preserve">{t.note}</p>}
                      {t.kind === "remark" && t.noteHash && (
                        <p className="muted small">
                          note hash <Hash value={t.noteHash} onToast={onToast} />
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card proof" aria-label="Proof and receipt">
            <h2>Proof</h2>
            <p className="small">
              Contract <code className="mono" title={CONTRACT_ADDRESS}>{CONTRACT_ADDRESS.slice(0, 10)}…</code>{" "}
              <CopyButton value={CONTRACT_ADDRESS} label="contract address" onToast={onToast} />{" "}
              <a href={etherscanAddress(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
                View on Sepolia Etherscan ↗
              </a>
            </p>
            <div className="action-bar no-print">
              <button type="button" className="btn secondary" onClick={() => window.print()}>
                Print receipt
              </button>
              <button type="button" className="btn secondary" onClick={exportFile}>
                Export case file
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
