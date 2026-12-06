import { useCallback, useEffect, useState } from "react";
import {
  CHAIN_ID,
  CONTRACT_ADDRESS,
  DEFAULT_ADMIN_ROLE,
  DEPLOY_BLOCK,
  configError,
  etherscanAddress,
  formatTime,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isUserRejection,
  parseTxError,
  queryChunked,
  rpcHealthLabel,
  shortAddr,
  shortHash,
} from "../lib/contract.js";
import { getActiveSignerInfo } from "../lib/activeSigner.js";
import { CopyButton } from "../lib/ui.jsx";

export default function AdminView({ account, onToast }) {
  const [isAdmin, setIsAdmin] = useState(null);
  const [ownStaff, setOwnStaff] = useState(null);
  const [checks, setChecks] = useState({});
  const [addr, setAddr] = useState("");
  const [busy, setBusy] = useState(false);
  const [feed, setFeed] = useState([]);
  const [feedState, setFeedState] = useState("idle");
  const [error, setError] = useState(null);
  const [blockNo, setBlockNo] = useState(null);
  const [rpcMs, setRpcMs] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    const cfg = configError();
    if (cfg) {
      setError(cfg);
      return;
    }
    try {
      const provider = getReadProvider();
      const contract = getReadContract(provider);
      const t0 = Date.now();
      try {
        setBlockNo(Number(await provider.getBlockNumber()));
        setRpcMs(Date.now() - t0);
      } catch {
        setRpcMs(null);
      }
      if (account) {
        try {
          setIsAdmin(await contract.hasRole(DEFAULT_ADMIN_ROLE, account));
        } catch {
          setIsAdmin(null);
        }
        try {
          const staffRole = await contract.STAFF_ROLE();
          const s = await contract.hasRole(staffRole, account);
          setOwnStaff(s);
          if (addr.trim() && /^0x[0-9a-fA-F]{40}$/.test(addr.trim())) {
            const v = await contract.hasRole(staffRole, addr.trim());
            setChecks({ [addr.trim().toLowerCase()]: v });
          } else if (!addr.trim()) {
            setChecks({ [account.toLowerCase()]: s });
          }
        } catch {
          /* ignore */
        }
      } else {
        setIsAdmin(null);
        setOwnStaff(null);
      }
      setFeedState("loading");
      try {
        const latest = await provider.getBlockNumber();
        const [granted, revoked] = await Promise.all([
          queryChunked(contract, contract.filters.RoleGranted(), Number(DEPLOY_BLOCK) || 0, Number(latest)),
          queryChunked(contract, contract.filters.RoleRevoked(), Number(DEPLOY_BLOCK) || 0, Number(latest)),
        ]);
        const items = [
          ...granted.filter((l) => !l.removed).map((l) => ({
            kind: "granted",
            blockNumber: l.blockNumber,
            logIndex: l.index ?? l.logIndex ?? 0,
            txHash: l.transactionHash,
            role: l.args?.role,
            account: l.args?.account,
            sender: l.args?.sender,
          })),
          ...revoked.filter((l) => !l.removed).map((l) => ({
            kind: "revoked",
            blockNumber: l.blockNumber,
            logIndex: l.index ?? l.logIndex ?? 0,
            txHash: l.transactionHash,
            role: l.args?.role,
            account: l.args?.account,
            sender: l.args?.sender,
          })),
        ].sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
        setFeed(items);
        setFeedState("done");
      } catch {
        setFeedState("failed");
      }
    } catch {
      setError("Could not reach Sepolia. Check your connection and retry.");
    }
  }, [account, addr]);

  useEffect(() => {
    load();
  }, [load]);

  async function setRole(grant) {
    if (busy) return;
    const target = addr.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(target)) {
      onToast("Enter a valid 0x address.", "alert");
      return;
    }
    setBusy(true);
    try {
      const { signer } = await getActiveSignerInfo();
      const contract = getWriteContract(signer);
      const staffRole = await contract.STAFF_ROLE();
      onToast("Waiting for confirmation… sending the role change.", "status");
      const tx = grant ? await contract.grantRole(staffRole, target) : await contract.revokeRole(staffRole, target);
      const rc = await tx.wait(1);
      if (rc && (rc.status === 0 || rc.status === 0n)) throw new Error("Transaction failed.");
      onToast(`Confirmed on-chain. Staff role ${grant ? "granted to" : "revoked from"} ${shortAddr(target)}.`, "status");
      setAddr("");
      await load();
    } catch (err) {
      onToast(isUserRejection(err) ? "You rejected the request." : parseTxError(err), "alert");
    } finally {
      setBusy(false);
    }
  }

  const roster = [...new Set(feed.map((f) => f.account).filter(Boolean))].slice(-20);

  return (
    <div className="view">
      <h1 className="page-title">Admin · roles &amp; deployment</h1>
      {error && <p className="banner error" role="alert">{error}</p>}
      {!account && <p className="banner stale" role="note">Connect the admin wallet to manage staff roles.</p>}
      {account && isAdmin === false && (
        <p className="banner error" role="note">
          {shortAddr(account)} is not an admin account. Role changes are disabled (the contract enforces this
          too). Only an admin wallet can grant or revoke.
        </p>
      )}

      <div className="two-col">
        <section className="card" aria-label="Deployment">
          <h2>Contract card</h2>
          <dl className="def">
            <div>
              <dt>Contract</dt>
              <dd>
                <code className="mono" title={CONTRACT_ADDRESS}>{shortAddr(CONTRACT_ADDRESS)}</code>{" "}
                <CopyButton value={CONTRACT_ADDRESS} label="contract address" onToast={onToast} />{" "}
                <a href={etherscanAddress(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer" className="small">
                  View on Sepolia Etherscan ↗
                </a>
              </dd>
            </div>
            <div><dt>Chain</dt><dd>Sepolia · {CHAIN_ID} (0xaa36a7)</dd></div>
            <div><dt>Deploy block</dt><dd className="mono">{DEPLOY_BLOCK || "not set"}</dd></div>
            {blockNo != null && <div><dt>Latest block</dt><dd className="mono">{blockNo}</dd></div>}
            <div>
              <dt>RPC health</dt>
              <dd role="status">
                {rpcMs == null ? "unreachable — check VITE_RPC_URL" : `ok · ${rpcMs} ms`} · {rpcHealthLabel()}
              </dd>
            </div>
          </dl>
          <div className="action-bar">
            <button type="button" className="btn secondary sm" onClick={load}>
              Re-check RPC
            </button>
          </div>
          <p className="muted small">
            Single admin key is a demo simplification. Production note: move admin rights to a multisig with a
            timelock before any real use.
          </p>
        </section>

        <section className="card" aria-label="Staff roles">
          <h2>Role roster</h2>
          <label htmlFor="role-addr" className="field-label">Wallet address</label>
          <div className="search-inputs">
            <input
              id="role-addr"
              placeholder="0x…"
              value={addr}
              onChange={(e) => setAddr(e.target.value)}
              className="mono"
              spellCheck={false}
            />
            <button type="button" className="btn secondary sm" onClick={load}>Check</button>
          </div>
          {addr.trim() && checks[addr.trim().toLowerCase()] !== undefined && (
            <p role="status" className="small">
              <code className="mono">{shortAddr(addr.trim())}</code> —{" "}
              <span className={checks[addr.trim().toLowerCase()] ? "badge yes" : "badge no"}>
                {checks[addr.trim().toLowerCase()] ? "STAFF" : "not staff"}
              </span>
            </p>
          )}
          {account && (
            <p role="status" className="small">
              <code className="mono">{shortAddr(account)}</code> —{" "}
              <span className={ownStaff ? "badge yes" : "badge no"}>{ownStaff ? "STAFF" : "not staff"}</span>{" "}
              <span className={isAdmin ? "badge yes" : "badge no"}>{isAdmin ? "ADMIN" : "not admin"}</span>
            </p>
          )}
          {roster.length > 0 && (
            <div>
              <h3 className="small">Recently seen in role feed</h3>
              <ul className="roster">
                <RosterList roster={roster} onToast={onToast} />
              </ul>
            </div>
          )}
          <div className="action-bar">
            <button type="button" className="btn primary" disabled={busy || isAdmin !== true} onClick={() => setRole(true)} aria-busy={busy}>
              {busy ? "Waiting for confirmation…" : "Grant staff"}
            </button>
            <button type="button" className="btn danger" disabled={busy || isAdmin !== true} onClick={() => setRole(false)} aria-busy={busy}>
              {busy ? "Waiting for confirmation…" : "Revoke staff"}
            </button>
          </div>
          {isAdmin !== true && account && <p className="muted small">Only an admin wallet can grant or revoke.</p>}
        </section>
      </div>

      <section className="card" aria-label="Role change history">
        <h2>Role changes (live feed)</h2>
        {feedState === "loading" && (
          <div aria-busy="true">
            <div className="skel skel-line" aria-hidden="true" />
            <p role="status" className="muted small">Reading role events…</p>
          </div>
        )}
        {feedState === "failed" && (
          <p className="muted" role="status">
            Could not load history — showing current status only.{" "}
            <button type="button" className="btn secondary sm" onClick={load}>Retry</button>
          </p>
        )}
        {feedState === "done" && feed.length === 0 && <p className="muted">No role changes since deployment.</p>}
        {feedState === "done" && feed.length > 0 && (
          <ol className="timeline compact">
            {feed.map((f, i) => (
              <li key={i} className="tl-item">
                <span className="tl-dot" aria-hidden="true" />
                <div className="tl-body">
                  <p className="tl-title">
                    Staff role {f.kind} — <code className="mono" title={f.account}>{shortAddr(f.account)}</code>
                  </p>
                  <p className="tl-meta">
                    by <code className="mono" title={f.sender}>{shortAddr(f.sender)}</code> · Block{" "}
                    <span className="mono">{f.blockNumber}</span>
                    {f.txHash ? <> · <a href={`https://sepolia.etherscan.io/tx/${f.txHash}`} target="_blank" rel="noreferrer">tx {shortHash(f.txHash)} ↗</a></> : null}
                    {" "}· {formatTime(new Date())} · role{" "}
                    <code className="mono" title={f.role}>{shortHash(String(f.role))}</code>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function RosterList({ roster, onToast }) {
  const [roles, setRoles] = useState({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const provider = getReadProvider();
        const contract = getReadContract(provider);
        const staffRole = await contract.STAFF_ROLE();
        const out = {};
        for (const a of roster.slice(0, 20)) {
          try {
            out[a.toLowerCase()] = await contract.hasRole(staffRole, a);
          } catch {
            /* ignore */
          }
        }
        if (!cancelled) setRoles(out);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roster.join(",")]);
  return (
    <>
      {roster.map((a) => (
        <li key={a} className="roster-row">
          <code className="mono" title={a}>{shortAddr(a)}</code>{" "}
          <CopyButton value={a} label="address" onToast={onToast} />{" "}
          <span className={roles[a.toLowerCase()] ? "badge yes" : "badge no"}>
            {roles[a.toLowerCase()] === undefined ? "…" : roles[a.toLowerCase()] ? "STAFF" : "not staff"}
          </span>
        </li>
      ))}
    </>
  );
}
