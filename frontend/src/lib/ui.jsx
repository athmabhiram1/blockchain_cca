import { useEffect, useRef } from "react";
import { STATUS_HELP, shortAddr, shortHash, statusLabel } from "./contract.js";
import Icon from "./Icon.jsx";

const STATUS_KEYS = ["pending", "review", "resolved", "closed"];
const STATUS_ICONS = ["clock", "eye", "check", "lock"];

/** Status is always label + icon + colour, never colour alone. */
export function StatusChip({ status }) {
  const i = Number(status);
  const key = STATUS_KEYS[i] ?? "pending";
  return (
    <span className={`chip chip-${key}`} title={STATUS_HELP[i] || undefined}>
      <Icon name={STATUS_ICONS[i] ?? "clock"} size={16} />
      {statusLabel(i)}
    </span>
  );
}

/** Big rubber-stamp variant used on case slips. */
export function StatusStamp({ status, animate }) {
  const i = Number(status);
  const key = STATUS_KEYS[i] ?? "pending";
  return (
    <span className={`stamp stamp-${key}${animate ? " stamp-in" : ""}`} title={STATUS_HELP[i] || undefined}>
      <Icon name={STATUS_ICONS[i] ?? "clock"} size={20} />
      {statusLabel(i)}
    </span>
  );
}

export function CopyButton({ value, label, onToast, text = "Copy" }) {
  async function copy() {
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
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm"
      onClick={copy}
      aria-label={`Copy ${label || "value"}`}
      title={String(value || "")}
    >
      <Icon name="copy" size={16} />
      {text}
    </button>
  );
}

export function Notice({ tone = "info", title, children, action, role }) {
  const icon = { info: "info", warn: "warning", error: "error", success: "check", progress: "sync" }[tone] || "info";
  return (
    <div className={`notice notice-${tone}`} role={role || (tone === "error" ? "alert" : tone === "info" ? "note" : "status")}>
      {tone === "progress" ? <span className="spin" aria-hidden="true" style={{ borderColor: "var(--navy)", borderRightColor: "transparent", width: 18, height: 18, marginTop: 2 }} /> : <Icon name={icon} size={20} />}
      <div className="notice-body">
        {title ? <strong>{title}</strong> : null}
        {children ? <div>{children}</div> : null}
        {action ? <div className="row">{action}</div> : null}
      </div>
    </div>
  );
}

export function Spinner({ label }) {
  return (
    <span className="sync" role="status">
      <span className="spin" aria-hidden="true" />
      {label}
    </span>
  );
}

export function Skeleton({ h = 18, w = "100%", style }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} aria-hidden="true" />;
}

export function Empty({ icon = "search", title, children, action }) {
  return (
    <div className="empty">
      <Icon name={icon} size={36} />
      <h2 className="h3">{title}</h2>
      {children ? <p className="muted" style={{ maxWidth: "46ch" }}>{children}</p> : null}
      {action}
    </div>
  );
}

export function ConfirmModal({ open, title, body, confirmLabel, danger, busy, onCancel, onConfirm }) {
  const confirmRef = useRef(null);
  const dialogRef = useRef(null);
  const returnRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    returnRef.current = document.activeElement;
    confirmRef.current?.focus?.();
    function onKey(e) {
      if (e.key === "Escape" && !busy) onCancel?.();
      if (e.key === "Tab" && dialogRef.current) {
        const nodes = dialogRef.current.querySelectorAll("button:not([disabled]), [href], input, select, textarea");
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      returnRef.current?.focus?.();
    };
  }, [open, busy, onCancel]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onCancel} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={dialogRef} onClick={(e) => e.stopPropagation()}>
        <h2 className="h3">{title}</h2>
        <div className="stack">{body}</div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? "btn btn-danger" : "btn btn-primary"}
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            ref={confirmRef}
          >
            {busy ? "Waiting for confirmation…" : confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Addr({ value, onToast, full }) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="addr">
      <code className="mono" title={value}>
        {full ? value : shortAddr(value)}
      </code>
      <CopyButton value={value} label="address" onToast={onToast} />
    </span>
  );
}

export function Hash({ value, onToast, len }) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="addr">
      <code className="mono break" title={value}>
        {len === "full" ? value : shortHash(value)}
      </code>
      <CopyButton value={value} label="fingerprint" onToast={onToast} />
    </span>
  );
}

/** Collapsed "Technical details" disclosure. Children render inside the monospace box. */
export function TechDetails({ children, label = "Technical details" }) {
  return (
    <details className="tech">
      <summary>{label}</summary>
      <div className="tech-box">{children}</div>
    </details>
  );
}
