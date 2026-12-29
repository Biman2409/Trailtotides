"use client";

import { useEffect } from "react";

// The last resort: shown only when the layout around every page crashes, so it can't use the
// site's header, fonts or styles. Everything it needs is written here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error); }, [error]);
  const button = { display: "inline-block", padding: "13px 24px", borderRadius: 999, font: "inherit", fontWeight: 600, cursor: "pointer", textDecoration: "none" } as const;
  return (
    <html lang="en-IN">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#11100f", color: "#f3efe9", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong | Trail to Tides</title>
        <main style={{ maxWidth: 520, padding: 24 }}>
          <p style={{ margin: 0, fontWeight: 800 }}>Trail to Tides</p>
          <h1 style={{ fontSize: 34, lineHeight: 1.15, margin: "20px 0 12px" }}>Something went wrong on our side</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: "#c9c1b6", margin: "0 0 28px" }}>
            It isn&apos;t anything you did. Try again, and if it keeps happening, give it a few minutes.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button type="button" onClick={() => window.location.reload()} style={{ ...button, background: "#ff5100", color: "#1c1814", border: 0 }}>Try again</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, since the app itself crashed */}
            <a href="/" style={{ ...button, color: "#f3efe9", border: "1px solid #57504a" }}>Back to home</a>
          </div>
        </main>
      </body>
    </html>
  );
}
