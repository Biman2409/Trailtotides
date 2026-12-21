// Feature-use events. Each one goes to our own site_events table through /api/event (Vercel
// Web Analytics on our plan counts page views only), and to gtag / dataLayer if either is ever
// on the page. Safe to call anywhere: it never throws and never blocks the UI.
type Props = Record<string, string | number | boolean>;

// Book clicks are already stored, with more detail, by recordOutbound() in outbound_clicks
const STORED_ELSEWHERE = new Set(["book_click"]);

export function track(event: string, props: Props = {}) {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as {
      gtag?: (...args: unknown[]) => void;
      dataLayer?: unknown[];
    };
    if (typeof w.gtag === "function") w.gtag("event", event, props);
    else if (Array.isArray(w.dataLayer)) w.dataLayer.push({ event, ...props });
    window.dispatchEvent(new CustomEvent("ttt:track", { detail: { event, props } }));
    if (!STORED_ELSEWHERE.has(event)) send(event, props);
  } catch {
    // analytics must never break the UI
  }
}

function send(event: string, props: Props) {
  const payload = JSON.stringify({ event, path: window.location.pathname, props });
  const sent = navigator.sendBeacon?.("/api/event", new Blob([payload], { type: "application/json" }));
  if (!sent) fetch("/api/event", { method: "POST", body: payload, keepalive: true }).catch(() => {});
}
