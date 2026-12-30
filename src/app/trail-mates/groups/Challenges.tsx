"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Flag, Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import MatePicker from "@/components/mates/MatePicker";
import PersonFace from "@/components/people/PersonFace";
import { challengeLine, endChoices, endLabel, goalLine, MAX_GOAL, MAX_IN_CHALLENGE, type Challenge } from "@/lib/challenges";
import type { Invitee } from "@/lib/mates";
import { announceEarned } from "@/lib/awardXP";
import { SAY } from "@/lib/messages";
import { answerChallenge, endChallenge, startChallenge } from "../challengeActions";

const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" }, faint = { color: "var(--text-tertiary)" };
const btn = "inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", ...soft };

export default function Challenges({ list, mates, today }: { list: Challenge[]; mates: Invitee[]; today: string }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(job: Promise<{ error?: string }>, done: string) {
    setBusy(true);
    const res = await job.catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) toast.error(res.error); else { toast.success(done); announceEarned(); }
    router.refresh();
    return !res.error;
  }

  return (
    <div className="mt-4 space-y-3">
      {!list.length && !starting && <p className="rounded-2xl p-5 text-[14.5px] leading-relaxed" style={{ ...card, ...soft }}>{mates.length ? "Three adventures by summer? Ten by the end of the year? Pick a number, pick your mates, and see who gets there." : "Once you have a Trail Mate, you can challenge each other to finish a number of adventures by a date."}</p>}
      <ul className="space-y-3">{list.map((c) => <One key={c.id} c={c} busy={busy} run={run} />)}</ul>
      {mates.length > 0 && (starting ? <Start mates={mates} today={today} busy={busy} onClose={() => setStarting(false)} onStart={async (x) => { if (await run(startChallenge(x), "Challenge sent. Boots on.")) setStarting(false); }} />
        : <button type="button" onClick={() => setStarting(true)} className={`${btn} h-11 text-[#1c1814]`} style={{ background: "#ff5100" }}><Flag className="w-4 h-4" />Start a challenge</button>)}
    </div>
  );
}

function One({ c, busy, run }: { c: Challenge; busy: boolean; run: (job: Promise<{ error?: string }>, done: string) => void }) {
  const [sure, setSure] = useState(false);
  const title = `${goalLine(c.goal)} by ${endLabel(c.ends)}`;
  if (c.asked) return (
    <li className="rounded-2xl p-5" style={{ background: "rgba(255,81,0,0.08)", border: "1px solid rgba(255,81,0,0.3)" }}>
      <p className="text-[14.5px] leading-relaxed" style={soft}><b style={strong}>{c.asked}</b> challenges you: <b style={strong}>{title}</b>.</p>
      <p className="mt-1 text-[13px] leading-relaxed" style={faint}>If you&apos;re in, everyone in it sees your name, your picture and how many you&apos;ve logged since {endLabel(c.starts)}.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} onClick={() => run(answerChallenge(c.id, true), "You're in. Boots on.")} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}>I&apos;m in</button>
        <button type="button" disabled={busy} onClick={() => run(answerChallenge(c.id, false), "No problem. We won't tell them.")} className={btn} style={line}>Not this time</button>
      </div>
    </li>
  );
  return (
    <li className="rounded-2xl p-5" style={card}>
      <p className="font-semibold text-[16px]" style={strong}>{title}</p>
      <p className="text-[14px] mt-0.5" style={soft}>{challengeLine(c)}{!c.over && c.waiting > 0 && c.people.length > 1 ? ` ${c.waiting} still to answer.` : ""}</p>
      <ul className="mt-4 space-y-3">
        {c.people.map((p, n) => (
          <li key={p.username ?? `${p.name}-${n}`} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3">
            <PersonFace name={p.name} avatarId={p.avatarId} avatarUrl={p.avatarUrl} size={34} />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold truncate" style={strong}>{p.me ? "You" : p.name}</span>
              <span className="mt-1.5 flex gap-[3px]" aria-hidden>{Array.from({ length: c.goal }, (_, i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < p.done ? "#ff5100" : "rgba(var(--fg-rgb),0.12)" }} />)}</span>
            </span>
            <span className="text-[13.5px] font-semibold tabular-nums inline-flex items-center gap-1" style={p.done >= c.goal ? { color: "var(--accent-ink)" } : soft}>{p.done >= c.goal && <Check className="w-4 h-4" />}{p.done}<span className="sr-only">of {c.goal}</span></span>
          </li>
        ))}
      </ul>
      {!c.over && (sure ? (
        <div className="mt-4 flex items-center gap-2 text-[13.5px]" style={strong}>
          <button type="button" disabled={busy} onClick={() => run(c.mine ? endChallenge(c.id) : answerChallenge(c.id, false), c.mine ? "Challenge called off." : "You're out of this one.")} className={`${btn} bg-red-600 text-white`}>{c.mine ? "End it for everyone" : "Leave"}</button>
          <button type="button" onClick={() => setSure(false)} className={btn} style={line}>Keep going</button>
        </div>
      ) : <button type="button" onClick={() => setSure(true)} className="mt-3 min-h-9 text-[13px] font-semibold" style={faint}>{c.mine ? "End this challenge" : "Leave this challenge"}</button>)}
    </li>
  );
}

function Start({ mates, today, busy, onStart, onClose }: { mates: Invitee[]; today: string; busy: boolean; onStart: (x: { goal: number; ends: string; to: string[] }) => void; onClose: () => void }) {
  const ends = endChoices(today);
  const [goal, setGoal] = useState(3);
  const [end, setEnd] = useState(ends[0].day);
  const [to, setTo] = useState<string[]>([]);
  const step = (by: number) => setGoal((g) => Math.min(MAX_GOAL, Math.max(1, g + by)));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onStart({ goal, ends: end, to }); }} className="rounded-2xl p-5 space-y-5" style={card}>
      <div>
        <p className="text-[14px] font-semibold mb-2" style={strong}>How many adventures?</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => step(-1)} disabled={goal <= 1} aria-label="One fewer" className="w-11 h-11 grid place-items-center rounded-full disabled:opacity-40" style={line}><Minus className="w-4 h-4" /></button>
          <output className="min-w-10 text-center text-3xl font-black tabular-nums" style={strong}>{goal}</output>
          <button type="button" onClick={() => step(1)} disabled={goal >= MAX_GOAL} aria-label="One more" className="w-11 h-11 grid place-items-center rounded-full disabled:opacity-40" style={line}><Plus className="w-4 h-4" /></button>
        </div>
      </div>
      <fieldset>
        <legend className="text-[14px] font-semibold mb-2" style={strong}>By when?</legend>
        <div className="flex flex-wrap gap-2">
          {ends.map((e) => (
            <label key={e.day} className="inline-flex items-center h-11 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer has-[:focus-visible]:ring-2 ring-[#ff5100]/60" style={end === e.day ? { background: "rgba(255,81,0,0.14)", border: "1px solid #ff5100", color: "var(--accent-ink)" } : line}>
              <input type="radio" name="ends" className="sr-only" checked={end === e.day} onChange={() => setEnd(e.day)} />{e.label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[14px] font-semibold mb-1.5" style={strong}>Who&apos;s up for it?</legend>
        <MatePicker mates={mates} chosen={to} onChange={setTo} room={MAX_IN_CHALLENGE - 1} />
      </fieldset>
      <p className="text-[13px] leading-relaxed" style={faint}>It counts adventures in your trip logs, by the date on them, from today. Everyone who joins sees each other&apos;s name, picture and count.</p>
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !to.length} className={`${btn} h-11 text-[#1c1814]`} style={{ background: "#ff5100" }}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}Send the challenge</button>
        <button type="button" onClick={onClose} className={`${btn} h-11`} style={line}>Not now</button>
      </div>
    </form>
  );
}
