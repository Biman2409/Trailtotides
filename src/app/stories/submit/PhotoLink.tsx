"use client";

import { useState } from "react";
import { Image as ImageIcon, Loader2 } from "lucide-react";

const SLOW = 12_000;

/** Whether an address really shows a picture */
const opens = (url: string) => new Promise<boolean>((done) => {
  const img = new window.Image();
  const timer = setTimeout(() => done(false), SLOW);
  img.onload = () => { clearTimeout(timer); done(img.naturalWidth > 1); };
  img.onerror = () => { clearTimeout(timer); done(false); };
  img.src = url;
});

/** A cover photo from a link. It's only used once the picture has opened, so a link to a web page can't slip through. */
export default function PhotoLink({ className, style, onUse, describedBy }: { className: string; style: React.CSSProperties; onUse: (url: string) => void; describedBy?: string }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function use() {
    const link = url.trim();
    if (!link || busy) return;
    if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(link)) { setProblem("That link doesn't look right. Use one starting with https://"); return; }
    setBusy(true);
    setProblem("");
    const ok = await opens(link);
    setBusy(false);
    if (ok) onUse(link);
    else setProblem("We couldn't open a photo there. The link has to go to the picture itself, not the page it's on.");
  }

  return (
    <>
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--text-tertiary)" }} />
          <input type="url" inputMode="url" maxLength={2000} value={url} onChange={(e) => { setUrl(e.target.value); setProblem(""); }}
            // Enter here means this link, not the whole story
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); use(); } }}
            placeholder="https://…" aria-label="Link to a photo" aria-describedby={problem ? "e-photo-link" : describedBy} className={`${className} pl-10 text-[14px]`} style={style} />
        </div>
        <button type="button" onClick={use} disabled={busy || !url.trim()} className="shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 text-[14px] font-semibold transition-colors hover:border-[#ff5100]/50 disabled:opacity-50"
          style={{ color: "var(--text-primary)", border: "1px solid var(--border-default)" }}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? "Checking" : "Use link"}
        </button>
      </div>
      {problem && <p id="e-photo-link" role="alert" className="text-[12.5px] mt-1.5" style={{ color: "#ef4444" }}>{problem}</p>}
    </>
  );
}
