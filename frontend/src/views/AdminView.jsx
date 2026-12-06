import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import SignInPanel from "../components/SignInPanel.jsx";
import Icon from "../lib/Icon.jsx";
import { Addr, ConfirmModal, CopyButton, Empty, Notice, Skeleton, TechDetails } from "../lib/ui.jsx";
import { useToast } from "../lib/toast.jsx";
import { useWallet } from "../lib/wallet.jsx";
import {
  CONTRACT_ADDRESS,
  DEFAULT_ADMIN_ROLE,
  DEPLOY_BLOCK,
  NETWORK_LABEL,
  NETWORK_NAME,
  configError,
  etherscanAddress,
  etherscanTx,
  getReadContract,
  getReadProvider,
  getWriteContract,
  isUserRejection,
  parseTxError,
  queryChunked,
  rpcHealthLabel,
  shortAddr,
  timeAgo,
} from "../lib/contract.js";

const MAX_TRIES = 8;
const RETRY_MS = 1500;
const FEED_MAX = 20;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lc = (a) => String(a || "").toLowerCase();
const clock = (d) => d.toLocaleTimeString("en-GB", { hour12: false });

/** Sort key: block, then log index. */
function byPosition(a, b) {
  return a.blockNumber - b.blockNumber || (a.index ?? a.logIndex ?? 0) - (b.index ?? b.logIndex ?? 0);
}

function LinkOut({ href, children }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

/* ---------- Registry health card ---------- */
function HealthCard({ toast }) {
  const [ping, setPing] = useState({ state: "checking", ms: null, block: null });
  const [total, setTotal] = useState({ state: "loading", value: null });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const check = useCallback(async () => {
    setPing({ state: "checking", ms: null, block: null });
    setTotal({ state: "loading", value: null });
    try {
      const provider = getReadProvider();
      const t0 = performance.now();
      const block = await provider.getBlockNumber();
      const ms = Math.round(performance.now() - t0);
      if (alive.current) setPing({ state: "ok", ms, block });
      try {
        const n = await getReadContract(provider).totalComplaints();
        if (alive.current) setTotal({ state: "ok", value: n.toString() });
      } catch {
        if (alive.current) setTotal({ state: "error", value: null });
      }
    } catch {
      if (alive.current) {
        setPing({ state: "down", ms: null, block: null });
        setTotal({ state: "error", value: null });
      }
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const explorer = etherscanAddress(CONTRACT_ADDRESS);
  return (
    <section className="card stack" aria-labelledby="health-h">
      <h2 className="h3" id="health-h">
        Registry health
      </h2>
      <dl className="dl">
        <dt>Network</dt>
        <dd>{NETWORK_LABEL}</dd>
        <dt>Contract</dt>
        <dd>
          <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Addr value={CONTRACT_ADDRESS} onToast={toast} />
            {explorer ? <LinkOut href={explorer}>View on explorer</LinkOut> : null}
          </span>
        </dd>
        <dt>Deployed at block</dt>
        <dd>{DEPLOY_BLOCK ? DEPLOY_BLOCK.toLocaleString("en-IN") : "Not configured"}</dd>
        <dt>Read connection</dt>
        <dd>
          <span className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <span>{rpcHealthLabel()}</span>
            <span role="status">
              {ping.state === "checking" ? <span className="sync"><span className="spin" aria-hidden="true" />Checking…</span> : null}
              {ping.state === "ok" ? <strong>Connected · {ping.ms} ms</strong> : null}
              {ping.state === "down" ? <strong style={{ color: "var(--err-ink)" }}>Cannot reach the network</strong> : null}
            </span>
            {ping.state !== "checking" ? (
              <button type="button" className="btn btn-sm" onClick={check}>
                {ping.state === "down" ? "Retry" : "Check again"}
              </button>
            ) : null}
          </span>
        </dd>
        <dt>Complaints recorded</dt>
        <dd>
          {total.state === "loading" ? <Skeleton h={18} w={60} /> : total.state === "ok" ? total.value : <span className="muted">Unavailable</span>}
        </dd>
      </dl>
    </section>
  );
}

/* ---------- main view ---------- */
export default function AdminView() {
  const wallet = useWallet();
  const toast = useToast();
  const me = lc(wallet.account);
  const isAdmin = wallet.isAdmin;
  const cfgError = configError();

  const [data, setData] = useState(null); // { staff, admins, feed }
  const [loadError, setLoadError] = useState(null);
  const [syncing, setSyncing] = useState(0);
  const [syncedAt, setSyncedAt] = useState(null);
  const [action, setAction] = useState({ phase: "idle", text: "" });
  const [pending, setPending] = useState(null); // { type, addr }
  const [input, setInput] = useState("");
  const [touched, setTouched] = useState(false);

  const alive = useRef(true);
  const seq = useRef(0);
  const applied = useRef(0);
  const staffRole = useRef(null);
  const blockTimes = useRef(new Map());
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const busy = action.phase === "approval" || action.phase === "recording" || action.phase === "syncing";

  /** Reads events + verifies with hasRole. Returns { staff, admins, feed, eventStaff } or throws. */
  const load = useCallback(async () => {
    const mine = ++seq.current;
    setSyncing((n) => n + 1);
    try {
      const contract = getReadContract();
      const provider = contract.runner.provider;
      if (!staffRole.current) staffRole.current = (await contract.STAFF_ROLE()).toLowerCase();
      const STAFF = staffRole.current;
      const latest = await provider.getBlockNumber();
      const [granted, revoked] = await Promise.all([
        queryChunked(contract, contract.filters.RoleGranted(), DEPLOY_BLOCK, latest),
        queryChunked(contract, contract.filters.RoleRevoked(), DEPLOY_BLOCK, latest),
      ]);
      const events = [
        ...granted.map((l) => ({ kind: "granted", log: l })),
        ...revoked.map((l) => ({ kind: "revoked", log: l })),
      ]
        .map((e) => ({
          kind: e.kind,
          role: lc(e.log.args[0]),
          account: ethers.getAddress(e.log.args[1]),
          sender: e.log.args[2] ? ethers.getAddress(e.log.args[2]) : null,
          blockNumber: e.log.blockNumber,
          index: e.log.index,
          txHash: e.log.transactionHash,
        }))
        .sort(byPosition);

      // replay in order
      const staffEv = new Map();
      const adminEv = new Map();
      for (const e of events) {
        const target = e.role === STAFF ? staffEv : e.role === DEFAULT_ADMIN_ROLE ? adminEv : null;
        if (!target) continue;
        if (e.kind === "granted") target.set(lc(e.account), e);
        else target.delete(lc(e.account));
      }
      const staffEvents = events.filter((e) => e.role === STAFF);
      const feedEvents = [...staffEvents].reverse().slice(0, FEED_MAX);

      // verify membership against current chain state
      const verify = async (map, role) => {
        const entries = [...map.values()];
        const ok = await Promise.all(entries.map((e) => contract.hasRole(role, e.account).catch(() => null)));
        return entries.filter((_, i) => ok[i] === true);
      };
      const [staffRows, adminRows] = await Promise.all([verify(staffEv, STAFF), verify(adminEv, DEFAULT_ADMIN_ROLE)]);

      // block timestamps (cached)
      const needed = new Set([...staffRows, ...feedEvents].map((e) => e.blockNumber));
      await Promise.all(
        [...needed]
          .filter((b) => !blockTimes.current.has(b))
          .map(async (b) => {
            try {
              const blk = await provider.getBlock(b);
              blockTimes.current.set(b, blk ? Number(blk.timestamp) : null);
            } catch {
              /* leave unset: shows "time unavailable" */
            }
          })
      );
      const withTime = (e) => ({ ...e, time: blockTimes.current.get(e.blockNumber) ?? null });
      const result = {
        staff: staffRows.map(withTime).sort((a, b) => b.blockNumber - a.blockNumber),
        admins: adminRows.map((e) => e.account),
        feed: feedEvents.map(withTime),
        eventStaff: new Set(staffEv.keys()),
      };
      if (alive.current && mine > applied.current) {
        applied.current = mine;
        setData(result);
        setLoadError(null);
        setSyncedAt(new Date());
      }
      return result;
    } catch (err) {
      if (alive.current && mine > applied.current) {
        setLoadError(err?.message && err.message.length < 200 ? err.message : "The network did not answer.");
      }
      throw err;
    } finally {
      if (alive.current) setSyncing((n) => Math.max(0, n - 1));
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || cfgError) return;
    load().catch(() => {});
  }, [isAdmin, cfgError, load]);

  /** Re-read until `check(result)` is true (logs can trail the chain head by a couple of blocks). */
  const reloadUntil = useCallback(
    async (check) => {
      for (let i = 0; i < MAX_TRIES; i += 1) {
        if (!alive.current) return false;
        try {
          const r = await load();
          if (check(r)) return true;
        } catch {
          /* keep trying */
        }
        await sleep(RETRY_MS);
      }
      return false;
    },
    [load]
  );

  /* ----- validation ----- */
  const staffSet = useMemo(() => new Set((data?.staff || []).map((s) => lc(s.account))), [data]);
  const trimmed = input.trim();
  const validation = useMemo(() => {
    if (!trimmed) return "Enter the wallet address of the person.";
    if (!ethers.isAddress(trimmed)) return "That is not a valid wallet address. It starts with 0x and has 42 characters.";
    if (/^0x0{40}$/i.test(trimmed)) return "The empty address (all zeros) cannot be used.";
    if (staffSet.has(lc(trimmed))) return "This wallet already has staff access.";
    return null;
  }, [trimmed, staffSet]);

  /* ----- writes ----- */
  async function run(type, addr) {
    if (busy) return;
    const granting = type === "grant";
    setPending(null);
    setAction({ phase: "approval", text: "" });
    try {
      const { signer } = await wallet.getSignerInfo();
      const contract = getWriteContract(signer);
      const role = staffRole.current || (await getReadContract().STAFF_ROLE());
      staffRole.current = lc(role);
      const tx = granting ? await contract.grantRole(role, addr) : await contract.revokeRole(role, addr);
      setAction({ phase: "recording", text: "" });
      await tx.wait();
      wallet.refreshBalance();
      wallet.refreshRoles();
      if (granting) {
        setInput("");
        setTouched(false);
      }
      setAction({ phase: "syncing", text: shortAddr(addr) });
      const target = lc(addr);
      const seen = await reloadUntil((r) => (granting ? r.eventStaff.has(target) : !r.eventStaff.has(target)));
      if (!alive.current) return;
      setAction({
        phase: "confirmed",
        text: `${shortAddr(addr)} ${granting ? "now has staff access" : "no longer has staff access"}.`,
        slow: !seen,
      });
      toast(granting ? "Staff access given." : "Staff access removed.", "status");
    } catch (err) {
      if (!alive.current) return;
      if (isUserRejection(err)) setAction({ phase: "rejected", text: "Nothing was recorded." });
      else setAction({ phase: "failed", text: parseTxError(err) });
    }
  }

  const refreshNow = () => {
    load().catch(() => {});
  };

  /* ----- gates ----- */
  const shell = (children) => (
    <div className="container stack" style={{ gap: 24 }}>
      <header className="navy-band">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h1">Registry administration</h1>
          <p className="muted">Decide who can handle complaints.</p>
        </div>
      </header>
      {children}
    </div>
  );

  if (!wallet.account) {
    return shell(
      <SignInPanel title="Admin sign-in">Sign in to manage which wallets have staff access. Only admins can change it.</SignInPanel>
    );
  }
  if (wallet.rolesLoading) {
    return shell(
      <section className="card stack" role="status" aria-label="Checking your access">
        <Skeleton h={22} w="40%" />
        <Skeleton h={16} />
        <Skeleton h={16} w="70%" />
        <span className="muted small">Checking your access…</span>
      </section>
    );
  }
  if (!isAdmin) {
    return shell(
      <section className="card card-gold stack" aria-label="Admin access required">
        <div className="row" style={{ gap: 10 }}>
          <Icon name="lock" size={24} />
          <h2 className="h3">Admin access required</h2>
        </div>
        <p>
          You are signed in as <Addr value={wallet.account} onToast={toast} />. This wallet does not hold the admin role.
        </p>
        <p className="muted">Only wallets with the admin role can change who has staff access. Ask a current admin if you need a change.</p>
      </section>
    );
  }

  const staff = data?.staff || [];
  const admins = data?.admins || [];
  const feed = data?.feed || [];
  const firstLoad = !data && !loadError;

  const syncLine = (
    <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
      <span className="sync" role="status">
        {syncing > 0 ? (
          <>
            <span className="spin" aria-hidden="true" />
            Refreshing…
          </>
        ) : syncedAt ? (
          `Up to date as of ${clock(syncedAt)}`
        ) : (
          "Not loaded yet"
        )}
      </span>
      <button type="button" className="btn btn-sm" onClick={refreshNow} disabled={syncing > 0}>
        Refresh
      </button>
    </div>
  );

  const noticeFor = () => {
    switch (action.phase) {
      case "approval":
        return <Notice tone="progress" title="Waiting for your approval">Approve the request in your wallet. Nothing is recorded until you do.</Notice>;
      case "recording":
        return <Notice tone="progress" title="Recording the change">Waiting for the network to confirm. This usually takes under a minute.</Notice>;
      case "syncing":
        return <Notice tone="progress" title="Confirmed. Updating the lists">Refreshing the roster for {action.text}.</Notice>;
      case "confirmed":
        return (
          <Notice tone="success" title="Done">
            {action.text}
            {action.slow ? " The lists may take a moment to catch up. Use Refresh if they have not changed." : ""}
          </Notice>
        );
      case "rejected":
        return <Notice tone="warn" title="You rejected the request">{action.text}</Notice>;
      case "failed":
        return <Notice tone="error" title="The change was not made">{action.text}</Notice>;
      default:
        return null;
    }
  };

  const showErr = input !== "" || touched ? validation : null;

  return shell(
    <>
      {cfgError ? <Notice tone="error" title="Registry is not configured">{cfgError}</Notice> : null}

      <section className="card stack" aria-labelledby="explain-h">
        <h2 className="h3" id="explain-h">
          What admins can do
        </h2>
        <p>Admins decide who is staff. An admin cannot handle complaints unless they are also given the Staff role (separation of duties).</p>
        <p className="muted">
          The registry will not let the last admin be removed, so there is always someone who can manage access. Every change below is recorded on {NETWORK_NAME} and
          can be seen by anyone.
        </p>
      </section>

      <HealthCard toast={toast} />

      {noticeFor()}

      <div className="split">
        <section className="stack" aria-labelledby="staff-h">
          <div className="spread" style={{ flexWrap: "wrap", gap: 8 }}>
            <h2 className="h3" id="staff-h">
              Staff roster
            </h2>
            {syncLine}
          </div>

          {loadError ? (
            <Notice
              tone="error"
              title="Could not load the roster"
              action={
                <button type="button" className="btn btn-sm" onClick={refreshNow} disabled={syncing > 0}>
                  Retry
                </button>
              }
            >
              The network did not answer. {data ? "The list below may be out of date." : "Check your connection and try again."}
            </Notice>
          ) : null}

          {firstLoad ? (
            <div className="card stack" role="status" aria-label="Loading roster">
              <Skeleton h={20} />
              <Skeleton h={20} w="80%" />
              <Skeleton h={20} w="60%" />
            </div>
          ) : data ? (
            staff.length === 0 ? (
              <Empty icon="staff" title="No staff yet">
                Nobody can update complaints until you give someone staff access. Use the form to add the first person.
              </Empty>
            ) : (
              <>
                <div className="table-wrap hide-mobile">
                  <table className="table">
                    <caption className="sr-only" style={{ position: "absolute", left: -9999 }}>
                      Wallets with staff access
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Address</th>
                        <th scope="col">Added</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((s) => (
                        <tr key={s.account}>
                          <td>
                            <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                              <Addr value={s.account} onToast={toast} />
                              {lc(s.account) === me ? <span className="badge badge-staff">You</span> : null}
                            </span>
                          </td>
                          <td>{timeAgo(s.time)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              style={{ minHeight: 44 }}
                              disabled={busy}
                              onClick={() => setPending({ type: "revoke", addr: s.account })}
                            >
                              Remove staff access
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="queue-cards" aria-label="Wallets with staff access">
                  {staff.map((s) => (
                    <div key={s.account} className="queue-card" style={{ cursor: "default" }}>
                      <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                        <Addr value={s.account} onToast={toast} />
                        {lc(s.account) === me ? <span className="badge badge-staff">You</span> : null}
                      </span>
                      <span className="muted small">Added {timeAgo(s.time)}</span>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ minHeight: 44 }}
                        disabled={busy}
                        onClick={() => setPending({ type: "revoke", addr: s.account })}
                      >
                        Remove staff access
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )
          ) : null}
        </section>

        <section className="card stack" aria-labelledby="add-h">
          <h2 className="h3" id="add-h">
            Add staff
          </h2>
          <p className="muted">Ask the person to sign in with Google first and copy their wallet address from the account menu (top right), then paste it here.</p>
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setTouched(true);
              if (!validation && !busy) setPending({ type: "grant", addr: ethers.getAddress(trimmed) });
            }}
          >
            <div className="field">
              <label htmlFor="staff-addr">Wallet address</label>
              <input
                id="staff-addr"
                className="input mono"
                value={input}
                placeholder="0x…"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={showErr ? "true" : "false"}
                aria-describedby={showErr ? "staff-addr-err" : undefined}
                onChange={(e) => setInput(e.target.value)}
                onBlur={() => setTouched(true)}
                disabled={busy}
              />
              {showErr ? (
                <p className="field-error" id="staff-addr-err" role="alert">
                  {showErr}
                </p>
              ) : null}
            </div>
            <div className="row">
              <button type="submit" className="btn btn-primary" style={{ minHeight: 44 }} disabled={busy}>
                Give staff access
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="card stack" aria-labelledby="admins-h">
        <h2 className="h3" id="admins-h">
          Admins
        </h2>
        <p className="muted small">Read-only. The last admin cannot be removed, so this list is never empty.</p>
        {firstLoad ? (
          <Skeleton h={20} w="60%" />
        ) : admins.length === 0 ? (
          <p className="muted">Admin list unavailable right now. Use Refresh.</p>
        ) : (
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, gap: 10 }}>
            {admins.map((a) => (
              <li key={a} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <Addr value={a} onToast={toast} />
                <span className="badge badge-admin">Admin</span>
                {lc(a) === me ? <span className="badge badge-staff">You</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card stack" aria-labelledby="feed-h">
        <div className="spread" style={{ flexWrap: "wrap", gap: 8 }}>
          <h2 className="h3" id="feed-h">
            Recent access changes
          </h2>
          {syncLine}
        </div>
        {firstLoad ? (
          <div className="stack" role="status" aria-label="Loading changes">
            <Skeleton h={18} />
            <Skeleton h={18} w="75%" />
          </div>
        ) : feed.length === 0 ? (
          <p className="muted">No staff access changes have been recorded yet.</p>
        ) : (
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, gap: 14 }}>
            {feed.map((e) => {
              const txUrl = etherscanTx(e.txHash);
              return (
                <li key={`${e.txHash}-${e.index}`} className="stack" style={{ gap: 6 }}>
                  <p>
                    <strong>{shortAddr(e.account)}</strong> was {e.kind === "granted" ? "given staff access" : "removed from staff"} ·{" "}
                    <span className="muted">{timeAgo(e.time)}</span>
                  </p>
                  <TechDetails>
                    <div>Wallet: {e.account}</div>
                    {e.sender ? <div>Changed by: {e.sender}</div> : null}
                    <div>
                      Transaction: {e.txHash} <CopyButton value={e.txHash} label="transaction hash" onToast={toast} />
                    </div>
                    <div>Block: {e.blockNumber}</div>
                    {txUrl ? (
                      <div>
                        <LinkOut href={txUrl}>View transaction on explorer</LinkOut>
                      </div>
                    ) : null}
                  </TechDetails>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmModal
        open={!!pending}
        danger={pending?.type === "revoke"}
        title={pending?.type === "grant" ? "Give staff access?" : "Remove staff access?"}
        confirmLabel={pending?.type === "grant" ? "Give staff access" : "Remove staff access"}
        busy={false}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && run(pending.type, pending.addr)}
        body={
          pending ? (
            <>
              <p>
                {pending.type === "grant" ? "This wallet will be able to update complaint statuses:" : "This wallet will no longer be able to update complaint statuses:"}
              </p>
              <p>
                <code className="mono break">{pending.addr}</code>
              </p>
              <p className="muted">This change is recorded on {NETWORK_NAME} and is public. You will be asked to approve it in your wallet.</p>
            </>
          ) : null
        }
      />
    </>
  );
}
