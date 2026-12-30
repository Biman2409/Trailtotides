"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Compass, Loader2, MessageCircle, UsersRound } from "lucide-react";
import { toast } from "sonner";
import PersonFace from "@/components/people/PersonFace";
import ReportButton from "@/components/people/ReportButton";
import { askHref, chatHref, MAX_COMPANY_NOTE, monthChoices, monthLabel } from "@/lib/mates";
import type { TrailPeople, TrailPerson } from "@/lib/matesServer";
import { personHref } from "@/lib/people";
import { loginHref } from "@/lib/loginHref";
import { SAY } from "@/lib/messages";
import { useTripLog } from "@/contexts/TripLogContext";
import { lookForCompany, setAskMe, stopLooking } from "@/app/trail-mates/actions";

type State = { signedIn: false } | { signedIn: true; operator: true } | ({ signedIn: true; operator?: false } & TrailPeople);
const soft = { color: "var(--text-secondary)" }, strong = { color: "var(--text-primary)" };
const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const main = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814] disabled:opacity-60";
const plain = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", color: "var(--text-secondary)" };

/** People who've done this adventure and will talk about it, and people who want someone to go with */
export default function TrailCompany({ slug, name }: { slug: string; name: string }) {
  const { isDone } = useTripLog();
  const [state, setState] = useState<State | null>(null);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState(false);
  const [month, setMonth] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = isDone(slug);

  const load = useCallback(() => fetch(`/api/mates/trail?slug=${slug}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((d) => { setState(d); setFailed(false); }).catch(() => setFailed(true)), [slug]);
  useEffect(() => { load(); }, [load]);

  async function run(fn: () => Promise<{ error?: string }>, said: string) {
    setBusy(true); setError("");
    const res = await fn().catch(() => ({ error: SAY.offline }));
    if (res.error) setError(res.error); else { toast.success(said); setWriting(false); await load(); }
    setBusy(false);
  }

  if (failed) return <p className="text-[14px]" style={soft}>We couldn&apos;t load this just now. <button type="button" onClick={load} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Try again</button></p>;
  if (!state) return <p className="inline-flex items-center gap-2 text-[14px]" style={soft}><Loader2 className="w-4 h-4 animate-spin" />Looking around the trail…</p>;
  if (!state.signedIn) return <p className="text-[14px] leading-relaxed" style={soft}><Link href={loginHref(`/experiences/${slug}#company`)} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Log in</Link> to find people who&apos;ve done {name}, or someone to go with.</p>;
  if (state.operator) return <p className="text-[14px]" style={soft}>This part is for travellers.</p>;

  const { guides, company } = state;
  // Joining in needs both; Settings is where either is put right
  const me = { ...state.me, open: state.me.open && state.me.adult };
  const settings = <Link href="/settings#privacy" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>{state.me.open ? "Confirm you're 18 or over in Settings" : "Open your profile in Settings"}</Link>;
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold" style={strong}><Compass className="w-4 h-4" style={{ color: "var(--accent-ink)" }} />Done it, happy to help</h3>
        {guides.length ? <ul className="grid sm:grid-cols-2 gap-2.5">{guides.map((p) => <Person key={p.face.username} p={p} slug={slug} why="done" />)}</ul>
          : <p className="text-[14px]" style={soft}>Nobody&apos;s put their hand up yet{done ? ". You could be the first." : "."}</p>}
        {done && (me.open
          ? <button type="button" disabled={busy} onClick={() => run(() => setAskMe(slug, !me.asking), me.asking ? "Your hand's down. Nobody will be pointed your way." : "Your hand's up. People can ask you about it.")} className={plain} style={line} aria-pressed={me.asking}>{me.asking ? "Stop taking questions" : "I've done this, ask me"}</button>
          : <p className="text-[14px] leading-relaxed" style={soft}>You&apos;ve done this one. {settings} to help others plan it.</p>)}
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold" style={strong}><UsersRound className="w-4 h-4" style={{ color: "var(--accent-ink)" }} />Looking for company</h3>
        {company.length ? <ul className="grid sm:grid-cols-2 gap-2.5">{company.map((p) => <Person key={p.face.username} p={p} slug={slug} why="company" />)}</ul>
          : !me.post && <p className="text-[14px]" style={soft}>Nobody&apos;s looking right now. Say when you&apos;d like to go, and they&apos;ll find you.</p>}

        {me.post && !writing ? (
          <div className="rounded-2xl p-4 space-y-3" style={{ background: "rgba(255,81,0,0.07)", border: "1px solid rgba(255,81,0,0.22)" }}>
            <p className="text-[14px] leading-relaxed" style={soft}><b style={strong}>You&apos;re looking for company in {monthLabel(me.post.month)}.</b>{me.post.note && <> &ldquo;{me.post.note}&rdquo;</>} It comes down by itself when the month is over.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setMonth(me.post!.month); setNote(me.post!.note); setWriting(true); }} className={plain} style={line}>Change it</button>
              <button type="button" disabled={busy} onClick={() => run(() => stopLooking(slug), "Your post is down.")} className={plain} style={line}>Take it down</button>
            </div>
          </div>
        ) : !me.open ? <p className="text-[14px] leading-relaxed" style={soft}>Want to post? {settings} first, so people can see who they&apos;d be walking with.</p>
          : !writing ? <button type="button" onClick={() => { setMonth(monthChoices()[1]); setWriting(true); }} className={main} style={{ background: "#ff5100" }}><UsersRound className="w-4 h-4" />Find someone to go with</button> : (
            <form className="rounded-2xl p-4 space-y-4" style={card} onSubmit={(e) => { e.preventDefault(); run(() => lookForCompany({ slug, month, note }), "Your post is up. Fingers crossed for good company."); }}>
              <label className="block space-y-1.5"><span className="block text-[14px] font-semibold" style={strong}>When would you like to go?</span>
                <select value={month} onChange={(e) => setMonth(e.target.value)} className="w-full max-w-xs h-11 rounded-xl px-3 text-[16px] sm:text-[14px]" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", ...strong }}>{monthChoices().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
              <label className="block space-y-1.5"><span className="block text-[14px] font-semibold" style={strong}>A few words <span className="font-normal" style={{ color: "var(--text-tertiary)" }}>(optional)</span></span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={MAX_COMPANY_NOTE} rows={2} placeholder="First winter trek. Steady pace, lots of photo stops." className="w-full rounded-xl px-3.5 py-2.5 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", ...strong }} /></label>
              <p className="text-[13px] leading-relaxed" style={soft}>Any logged-in member can see this with your name and picture. Leave out phone numbers and exact dates. If you meet someone new, meet somewhere public first.</p>
              <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className={main} style={{ background: "#ff5100" }}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{me.post ? "Save" : "Post it"}</button><button type="button" onClick={() => setWriting(false)} className={plain} style={line}>Cancel</button></div>
            </form>
          )}
      </section>
      {error && <p role="alert" className="text-[14px] text-red-500">{error}</p>}
    </div>
  );
}

function Person({ p, slug, why }: { p: TrailPerson; slug: string; why: "done" | "company" }) {
  return (
    <li className="rounded-2xl p-4 flex flex-col gap-3" style={card}>
      <div className="flex items-center gap-3">
        <PersonFace {...p.face} size={42} />
        <div className="min-w-0 flex-1"><Link href={personHref(p.face.username)} className="block truncate font-semibold text-[14.5px] underline decoration-[#ff5100]/40 underline-offset-[3px]" style={strong}>{p.face.name}</Link>
          {p.month ? <p className="flex items-center gap-1.5 text-[13px]" style={soft}><CalendarDays className="w-3.5 h-3.5" />{monthLabel(p.month)}</p> : <p className="text-[13px]" style={soft}>{p.mates ? "Your Trail Mate" : `@${p.face.username}`}</p>}</div>
        {p.id && <ReportButton kind="company" target={p.id} />}
      </div>
      {p.note && <p className="text-[14px] leading-relaxed break-words" style={soft}>&ldquo;{p.note}&rdquo;</p>}
      <Link href={p.mates ? `${chatHref(p.face.username)}?about=${slug}` : askHref(p.face.username, slug, why)} className="mt-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold" style={{ border: "1px solid var(--border-default)", ...strong }}><MessageCircle className="w-4 h-4" />{p.mates ? "Message" : why === "done" ? "Ask about it" : "Say you're interested"}</Link>
    </li>
  );
}
