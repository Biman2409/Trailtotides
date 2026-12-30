"use client";

import { useState } from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import AdultTick from "@/components/people/AdultTick";
import { myInviteLink } from "@/app/trail-mates/linkActions";
import { inviteHref } from "@/lib/mates";
import { ADULTS_ONLY } from "@/lib/people";
import { SAY } from "@/lib/messages";
import { XP } from "@/lib/xp";

const main = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814] disabled:opacity-60";

/** Your own link. A friend who opens it, with an account or without one yet, is a tap away from being your mate. */
export default function InviteLink({ code: first, adult, isPrivate }: { code: string | null; adult: boolean; isPrivate: boolean }) {
  const [code, setCode] = useState(first);
  const [over18, setOver18] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState("");
  const url = code && typeof window !== "undefined" ? window.location.origin + inviteHref(code) : "";

  async function make(fresh?: boolean) {
    if (!adult && !over18) { setError(ADULTS_ONLY); return; }
    setBusy(true); setError(""); setSure(false);
    const res: { error?: string; code?: string } = await myInviteLink({ adult: over18 || undefined, fresh }).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (!res.code) { setError(res.error ?? SAY.oops); return; }
    setCode(res.code);
    if (fresh) toast.success("New link made. The old one has stopped working.");
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { setError("Couldn't copy it for you. Select the link and copy it."); }
  }
  async function share() {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: "Be my Trail Mate", text: "Join me on Trail to Tides, so we can plan a trip together.", url }); } catch { /* closed without sharing */ }
  }

  return (
    <div>
      <p className="text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>Friends not here yet? Send them your link. They sign up, tap once, and you&apos;re Trail Mates. You earn {XP.invite.xp} XP for each new member, up to {XP.invite.cap}.</p>
      {code ? (
        <>
          <div className="mt-3 flex items-center gap-1 rounded-xl pl-3.5 pr-1 h-12" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)" }}>
            <input readOnly suppressHydrationWarning value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Your invite link" className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[13.5px] outline-none truncate" style={{ color: "var(--text-secondary)" }} />
            <button type="button" onClick={copy} className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-[13.5px] font-semibold hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-primary)" }}>{copied ? <><Check className="w-4 h-4 text-emerald-500" />Copied</> : <><Copy className="w-4 h-4" />Copy</>}</button>
          </div>
          <button type="button" onClick={share} className={`${main} mt-3 w-full`} style={{ background: "#ff5100" }}><Share2 className="w-4 h-4" />Share my link</button>
          <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
            Anyone with it can become your mate, so send it to people you know.{" "}
            {sure ? <span className="inline-flex gap-3"><button type="button" onClick={() => make(true)} disabled={busy} className="min-h-9 font-semibold text-red-500">Replace it</button><button type="button" onClick={() => setSure(false)} className="min-h-9 font-semibold">Keep it</button></span>
              : <button type="button" onClick={() => setSure(true)} className="min-h-9 font-semibold underline underline-offset-2">Get a new link</button>}
          </p>
        </>
      ) : (
        <div className="mt-3 space-y-3">
          {isPrivate && <p className="text-[13.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>Your profile is private now. Making a link <b>opens it to your Trail Mates</b>, so they can see who you are. You can change that in Settings.</p>}
          {!adult && <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />}
          <button type="button" onClick={() => make()} disabled={busy} className={main} style={{ background: "#ff5100" }}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{isPrivate ? "Open to mates and get my link" : "Get my link"}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-[13.5px] text-red-500">{error}</p>}
    </div>
  );
}
