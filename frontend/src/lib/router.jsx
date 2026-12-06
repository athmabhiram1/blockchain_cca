import { useEffect, useState } from "react";

// Tiny History-API router. Paths: /, /report, /check, /how-it-works, /staff, /admin.
// vercel.json rewrites every path to index.html, so deep links like /check?id=7 work in production.

function normalize(p) {
  const clean = (p || "/").replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

function read() {
  const q = {};
  try {
    new URLSearchParams(window.location.search).forEach((v, k) => {
      q[k] = v;
    });
  } catch {
    /* ignore */
  }
  return { path: normalize(window.location.pathname), query: q };
}

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener("popstate", on);
    window.addEventListener("bms:nav", on);
    return () => {
      window.removeEventListener("popstate", on);
      window.removeEventListener("bms:nav", on);
    };
  }, []);
  return route;
}

export function navigate(to, { replace = false, scroll = true } = {}) {
  try {
    if (replace) window.history.replaceState(null, "", to);
    else window.history.pushState(null, "", to);
  } catch {
    window.location.assign(to);
    return;
  }
  window.dispatchEvent(new Event("bms:nav"));
  if (scroll) window.scrollTo({ top: 0 });
}

export function Link({ to, children, onClick, ...rest }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
