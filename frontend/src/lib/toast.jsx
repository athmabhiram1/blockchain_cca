import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";

const ToastContext = createContext({ pushToast: () => {} });
let nextId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef([]);

  const pushToast = useCallback((message, kind = "status") => {
    const id = ++nextId;
    setToasts((t) => [...t.slice(-3), { id, message, kind }]);
    const timer = setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "alert" ? 9000 : 6000);
    timers.current.push(timer);
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <p key={t.id} role={t.kind === "alert" ? "alert" : "status"} className={`toast ${t.kind}`}>
            <Icon name={t.kind === "alert" ? "error" : "check"} size={20} />
            <span>{t.message}</span>
            <button
              type="button"
              className="toast-x"
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext).pushToast;
}
