"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, Clock, Flag, Loader2, MessageCircle, UserMinus, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { answerRequest, askToBeMates, endMates, setBlocked } from "@/app/people/actions";
import { ADULTS_ONLY, blockWarning, MAX_NOTE, type Relation } from "@/lib/people";
import { chatHref } from "@/lib/mates";
import { announceEarned } from "@/lib/awardXP";
import { SAY } from "@/lib/messages";
import AdultTick from "./AdultTick";
import { ReportDialog } from "./ReportButton";

const main = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold transition-[filter] hover:brightness-110 disabled:opacity-60";
const quiet = "inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-[13px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", color: "var(--text-secondary)" };

/** Ask, answer, or part ways with someone, and block or report them */
export default function PersonActions({ username, name, relation, mateId, note, myProfilePrivate, adult, opener = "" }: {
  username: string; name: string; relation: Relation; mateId: string | null; note: string; myProfilePrivate: boolean;
  /** They've already said they're 18 or over */
  adult: boolean;
  /** Words to start a request with, when they came here to ask about an adventure */
  opener?: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(!!opener);
  const [text, setText] = useState(opener);
  const [over18, setOver18] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<"end" | "block" | null>(null);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState("");
  const first = name.split(/\s+/)[0];

  async function run(fn: () => Promise<{ error?: string }>, done: string, then?: () => void) {
    setBusy(true); setError("");
    const res = await fn().catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    toast.success(done);
    announceEarned();
    window.dispatchEvent(new Event("ttt:mates"));
    setAsking(false); setConfirming(null);
    if (then) then(); else router.refresh();
  }

  return (
    <div className="space-y-3">
      {relation === "none" && !asking && (
        <button type="button" onClick={() => setAsking(true)} className={`${main} text-[#1c1814]`} style={{ background: "#ff5100" }}><UserPlus className="w-4 h-4" />Add as Trail Mate</button>
      )}
      {relation === "none" && asking && (
        <form className="rounded-2xl p-4 space-y-3 max-w-lg" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
          onSubmit={(e) => { e.preventDefault(); if (!adult && !over18) { setError(ADULTS_ONLY); return; } run(() => askToBeMates({ username, note: text, openProfile: myProfilePrivate || undefined, adult: over18 || undefined }), `Request sent. Over to ${first}.`); }}>
          <label className="block text-[14px] font-semibold" htmlFor="mate-note" style={{ color: "var(--text-primary)" }}>Say hello <span className="font-normal" style={{ color: "var(--text-tertiary)" }}>(optional)</span></label>
          <textarea id="mate-note" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_NOTE} rows={2} placeholder="Loved your Kedarkantha photos. How was the snow?"
            className="w-full rounded-xl px-3.5 py-2.5 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }} />
          <p className="text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {first} will see your name, picture and note.
            {myProfilePrivate && <> Your profile is private now. Sending this <b>opens it to your Trail Mates</b>, so it goes both ways. You can change that in Settings.</>}
          </p>
          {!adult && <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={`${main} text-[#1c1814]`} style={{ background: "#ff5100" }}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{myProfilePrivate ? "Open to mates and send" : "Send request"}</button>
            <button type="button" onClick={() => setAsking(false)} className={main} style={line}>Not now</button>
          </div>
        </form>
      )}
      {relation === "sent" && mateId && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={main} style={line}><Clock className="w-4 h-4" />Request sent</span>
          <button type="button" disabled={busy} onClick={() => run(() => endMates(mateId), "Request taken back.")} className={quiet} style={{ color: "var(--text-secondary)" }}>Take it back</button>
        </div>
      )}
      {relation === "received" && mateId && (
        <div className="space-y-2">
          <p className="text-[14px]" style={{ color: "var(--text-primary)" }}><b>{first}</b> wants to be your Trail Mate.{note && <> &ldquo;{note}&rdquo;</>}</p>
          {!adult && <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => !adult && !over18 ? setError(ADULTS_ONLY) : run(() => answerRequest(mateId, true, over18 || undefined), `You and ${first} are Trail Mates.`)} className={`${main} text-[#1c1814]`} style={{ background: "#ff5100" }}><Check className="w-4 h-4" />Accept</button>
            <button type="button" disabled={busy} onClick={() => run(() => answerRequest(mateId, false), "Request declined. They won't be told.")} className={main} style={line}><X className="w-4 h-4" />Decline</button>
          </div>
        </div>
      )}
      {relation === "mates" && <span className={main} style={{ background: "rgba(255,81,0,0.12)", color: "var(--accent-ink)" }}><Check className="w-4 h-4" />Trail Mates</span>}
      {relation === "mates" && <Link href={chatHref(username)} className={`${main} ml-2 text-[#1c1814]`} style={{ background: "#ff5100" }}><MessageCircle className="w-4 h-4" />Message</Link>}

      {confirming ? (
        <div role="alertdialog" aria-label="Are you sure?" className="flex flex-wrap items-center gap-2 text-[13.5px]" style={{ color: "var(--text-primary)" }}>
          <span className="basis-full sm:basis-auto">{confirming === "end" ? `Remove ${first} from your Trail Mates?` : blockWarning(first)}</span>
          <button type="button" disabled={busy} className={`${quiet} bg-red-600 text-white`} onClick={() => confirming === "end"
            ? run(() => endMates(mateId!), `${first} is no longer a Trail Mate.`)
            : run(() => setBlocked(username, true), `${first} is blocked. You can undo it on your Trail Mates page.`, () => router.push("/trail-mates"))}>
            {confirming === "end" ? "Remove" : "Block"}
          </button>
          <button type="button" onClick={() => setConfirming(null)} className={quiet} style={line}>Keep</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-1 -ml-3" style={{ color: "var(--text-tertiary)" }}>
          {relation === "mates" && <button type="button" onClick={() => setConfirming("end")} className={quiet}><UserMinus className="w-3.5 h-3.5" />Remove</button>}
          <button type="button" onClick={() => setConfirming("block")} className={quiet}><Ban className="w-3.5 h-3.5" />Block</button>
          <button type="button" onClick={() => setReporting(true)} className={quiet}><Flag className="w-3.5 h-3.5" />Report</button>
        </div>
      )}
      {error && <p role="alert" className="text-[13.5px] text-red-500">{error}</p>}
      {reporting && <ReportDialog kind="profile" target={username} open onClose={(sent) => { setReporting(false); if (sent?.blocked) router.push("/trail-mates"); }} />}
    </div>
  );
}
