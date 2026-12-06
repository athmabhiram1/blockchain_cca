import { useEffect, useRef } from "react";
import { shortAddr, shortHash, statusName } from "./contract.js";

export function StatusChip({ status }) {
  const names = ["pending", "review", "resolved", "closed"];
  const cls = names[Number(status)] ?? "pending";
  return (
    <span className={`chip st-${cls}`}>
      <span className="chip-dot" aria-hidden="true" />
      {statusName(status)}
    </span>
  );
}

export function CopyButton({ value, label, onToast }) {
  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(String(value));
      if (onToast) onToast("Copied to clipboard.", "status");
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = String(value);
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        if (onToast) onToast("Copied to clipboard.", "status");
      } catch {
        if (onToast) onToast("Copy failed. Select the value manually.", "alert");
      }
    }
  }
  return (
    <button type="button" className="btn quiet sm" onClick={copy} aria-label={`Copy ${label || "value"}`} title={String(value || "")}>
      Copy
    </button>
  );
}

export function ConfirmModal({ open, title, body, confirmLabel, danger, busy, onCancel, onConfirm }) {
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus?.();
    function onKey(e) {
      if (e.key === "Escape") onCancel?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{title}</h2>
        <div className="modal-body">{body}</div>
        <div className="action-bar">
          <button type="button" className="btn secondary" onClick={onCancel} disabled={busy} ref={cancelRef}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? "btn danger" : "btn primary"}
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

export function Addr({ value, onToast }) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="addr">
      <code className="mono" title={value}>
        {shortAddr(value)}
      </code>{" "}
      <CopyButton value={value} label="address" onToast={onToast} />
    </span>
  );
}

export function Hash({ value, onToast, len }) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="addr">
      <code className="mono" title={value}>
        {len === "full" ? value : shortHash(value)}
      </code>{" "}
      <CopyButton value={value} label="hash" onToast={onToast} />
    </span>
  );
}
