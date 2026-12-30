"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Backpack, CalendarDays, CalendarPlus, Camera, Check, Loader2, PenLine, Plus, Stamp, X } from "lucide-react";
import { toast } from "sonner";
import { askTogether } from "@/app/trail-mates/actions";
import QuoteRequestButton from "@/app/experiences/[slug]/QuoteRequestButton";
import { useTripLog } from "@/contexts/TripLogContext";
import { adventures } from "@/lib/data";
import { QUOTE_REQUESTS } from "@/lib/features";
import { bestDate, dayLabel, MAX_DATES, MAX_ITEM, SHARED_KIT } from "@/lib/trips";
import { SAY } from "@/lib/messages";
import type { PlanState } from "./usePlan";

const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" }, faint = { color: "var(--text-tertiary)" };
const panel = "rounded-[24px] border p-5 sm:p-6";
const panelStyle = { background: "var(--bg-surface)", borderColor: "var(--border-subtle)" };
const main = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814] bg-[#ff5100] disabled:opacity-60";
const quiet = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", color: "var(--text-primary)" };
const field = "h-11 rounded-xl px-3 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-[#ff5100]/40";
const fieldStyle = { background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" };

export interface Seat { id: string; name: string }
interface Props { state: PlanState; me: string; runs: boolean; seats: Seat[]; picks: string[] }

const names = (ids: string[], seats: Seat[], me: string) => seats.filter((s) => ids.includes(s.id)).map((s) => (s.id === me ? "You" : s.name)).join(", ");
const Oops = ({ state, at }: { state: PlanState; at: string }) => (state.error?.at === at ? <p role="alert" className="mt-3 text-[13.5px] text-red-500">{state.error.text}</p> : null);

/** Once it's settled: where, when, how long to go, and what to do next */
export function TripBanner({ state, runs, seats, picks }: Omit<Props, "me">) {
  const [changing, setChanging] = useState(false);
  const { plan } = state;
  if (!plan?.trip) return null;
  const { trip } = plan, a = adventures.find((x) => x.slug === trip.slug), over = trip.phase.at === "after";
  const verified = a?.operators.filter((o) => o.verified).map((o) => o.name) ?? [];
  return (
    <section id="trip" className={`${panel} mt-5 scroll-mt-24`} style={panelStyle}>
      <div className="grid sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] gap-5 sm:gap-6 items-center">
        <Link href={`/experiences/${trip.slug}`} className="relative block aspect-[16/10] rounded-2xl overflow-hidden" tabIndex={-1} aria-hidden><Image src={trip.image} alt="" fill sizes="(max-width: 640px) 100vw, 240px" className="object-cover" /></Link>
        <div className="min-w-0">
          <p className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: "var(--accent-ink)" }}>{trip.when}</p>
          <h2 className="mt-1.5 text-xl font-bold leading-snug" style={strong}>{trip.name}</h2>
          <p className="mt-1 text-[14.5px]" style={soft}>{dayLabel(trip.start)} · {trip.line}</p>
          {!over && (
            <div className="mt-4 flex flex-wrap gap-2">
              {QUOTE_REQUESTS && verified.length > 0
                ? <span className="min-w-60"><QuoteRequestButton slug={trip.slug} name={trip.name} operators={verified} start={trip.start} people={seats.length} /></span>
                : <Link href={`/experiences/${trip.slug}#book-this-adventure`} className={main}>Compare operators</Link>}
              <Link href={`/experiences/${trip.slug}#safety`} className={quiet} style={line}>What to know first</Link>
              {runs && <button type="button" onClick={() => setChanging(!changing)} aria-expanded={changing} className={quiet} style={{ color: "var(--text-secondary)" }}>Change the trip</button>}
            </div>
          )}
        </div>
      </div>
      {changing && !over && (
        <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <Settle state={state} picks={picks} slug={trip.slug} day={trip.start} onDone={() => setChanging(false)} />
          <button type="button" disabled={state.busy} onClick={async () => { if (await state.change("settle", { do: "unsettle" })) setChanging(false); }} className="mt-3 min-h-9 text-[13.5px] font-semibold underline underline-offset-2" style={soft}>Go back to choosing</button>
        </div>
      )}
      {over && <AfterTrip state={state} />}
      {over && runs && <button type="button" disabled={state.busy} onClick={() => state.change("settle", { do: "unsettle" })} className="mt-4 min-h-9 text-[13.5px] font-semibold underline underline-offset-2" style={soft}>Plan the next one</button>}
      {over && <Oops state={state} at="settle" />}
    </section>
  );
}

/** Back home: log it, stamp it with the mates who were there, and share it */
function AfterTrip({ state }: { state: PlanState }) {
  const { plan } = state, { isDone, markDone } = useTripLog();
  const [busy, setBusy] = useState("");
  if (!plan?.trip || !plan.after) return null;
  const { trip, after } = plan, done = after.done || isDone(trip.slug);

  async function log() {
    setBusy("log");
    const saved = await markDone(trip.slug, trip.start);
    setBusy("");
    if (saved) toast.success("Done and dusted. It's in your log."); else toast.error("That one didn't make it into your log. Try again.");
    state.load();
  }
  async function stamp(username: string, name: string) {
    setBusy(username);
    const res = await askTogether({ username, slug: trip.slug }).catch(() => ({ error: SAY.offline }));
    setBusy("");
    if (res.error) toast.error(res.error); else toast.success(`Asked. If ${name} says yes, it's stamped on both your profiles.`);
    state.load();
  }

  return (
    <div className="mt-6 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
      <h3 className="text-lg font-bold" style={strong}>How was it?</h3>
      <ul className="mt-3 space-y-3 text-[14.5px]" style={soft}>
        <li className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {done ? <span className="inline-flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" />It&apos;s in your trip log</span>
            : <button type="button" onClick={log} disabled={!!busy} className={main}>{busy === "log" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}I did it</button>}
        </li>
        {done && after.mates.map((m) => {
          const first = m.name.split(/\s+/)[0];
          return (
            <li key={m.username}>
              {m.stamp === "yes" ? <span className="inline-flex items-center gap-2"><Stamp className="w-4 h-4" style={{ color: "var(--accent-ink)" }} />Stamped with {first}</span>
                : m.stamp === "asked" ? <span className="inline-flex items-center gap-2"><Stamp className="w-4 h-4" />Waiting for {first} to agree</span>
                : m.done ? <button type="button" disabled={!!busy} onClick={() => stamp(m.username, first)} className={quiet} style={{ border: "1px dashed rgba(255,81,0,0.5)", color: "var(--accent-ink)" }}><Stamp className="w-4 h-4" />Stamp it with {first}</button>
                : <span>{first} hasn&apos;t logged it yet. Give them a nudge, then stamp it together.</span>}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/experiences/${trip.slug}#community`} className={quiet} style={line}><Camera className="w-4 h-4" />Add photos</Link>
        <Link href={`/experiences/${trip.slug}#community`} className={quiet} style={line}><PenLine className="w-4 h-4" />Write a review</Link>
      </div>
    </div>
  );
}

/** For whoever runs the group: the adventure and the day, in one go */
function Settle({ state, picks, slug, day, onDone }: { state: PlanState; picks: string[]; slug?: string; day?: string; onDone?: () => void }) {
  const [where, setWhere] = useState(slug ?? picks[0] ?? "");
  const [when, setWhen] = useState(day ?? "");
  const list = [...new Set([...(slug ? [slug] : []), ...picks])].flatMap((s) => adventures.find((a) => a.slug === s) ?? []);
  // The list loads after the page does
  const first = list[0]?.slug;
  useEffect(() => { if (!where && first) setWhere(first); }, [where, first]);
  const best = state.plan ? bestDate(state.plan.dates)?.day : undefined;
  useEffect(() => { if (!day && best) setWhen((w) => w || best); }, [day, best]);
  if (!list.length) return <p className="text-[14px]" style={soft}>Put an adventure on the wishlist first. Then you can set the trip.</p>;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await state.change("settle", { do: "settle", slug: where, day: when })) { toast.success("Trip set. We've told the group."); onDone?.(); } }}>
      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <label className="flex-1 min-w-0 text-[13.5px] font-semibold" style={strong}>Adventure
          <select value={where} onChange={(e) => setWhere(e.target.value)} className={`${field} block mt-1.5 w-full font-normal`} style={fieldStyle}>{list.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</select>
        </label>
        <label className="text-[13.5px] font-semibold" style={strong}>Start day
          <input type="date" required min={state.plan?.today} value={when} onChange={(e) => setWhen(e.target.value)} className={`${field} block mt-1.5 w-full sm:w-44 font-normal`} style={fieldStyle} />
        </label>
        <button type="submit" disabled={state.busy || !where || !when} className={main}>Set the trip</button>
      </div>
      <Oops state={state} at="settle" />
    </form>
  );
}

/** Before it's settled: which days suit whom */
export function DatePoll({ state, me, runs, seats, picks }: Props) {
  const { plan } = state;
  const [day, setDay] = useState("");
  if (!plan || plan.trip) return null;
  const best = bestDate(plan.dates);
  return (
    <section id="dates" className={`${panel} scroll-mt-24`} style={panelStyle}>
      <h2 className="flex items-center gap-2 text-lg font-bold" style={strong}><CalendarDays className="w-[18px] h-[18px]" style={{ color: "var(--accent-ink)" }} />When can everyone go?</h2>
      <p className="text-[14px] mt-1 leading-relaxed" style={soft}>{plan.dates.length ? "Tap every start day you could make." : "Suggest a start day or two. Everyone taps the ones they can make."}</p>
      {plan.dates.length > 0 && (
        <ul className="mt-4 space-y-2">
          {plan.dates.map((d) => {
            const mine = d.yes.includes(me), n = d.yes.length;
            return (
              <li key={d.id} className="flex items-center gap-1">
                <button type="button" aria-pressed={mine} disabled={state.busy} onClick={() => state.change("dates", { do: "can", id: d.id, on: !mine })} className="relative overflow-hidden flex-1 min-w-0 flex items-center gap-3 min-h-14 rounded-xl px-3.5 py-2 text-left" style={{ border: `1px solid ${mine ? "#ff5100" : "var(--border-default)"}` }}>
                  <span aria-hidden className="absolute inset-y-0 left-0 transition-[width] duration-500" style={{ width: `${(n / Math.max(1, seats.length)) * 100}%`, background: "rgba(255,81,0,0.12)" }} />
                  <span aria-hidden className="relative shrink-0 w-5 h-5 rounded-md grid place-items-center" style={mine ? { background: "#ff5100", color: "#1c1814" } : { border: "1.5px solid var(--border-default)" }}>{mine && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
                  <span className="relative min-w-0 flex-1"><span className="block text-[14.5px] font-semibold" style={strong}>{dayLabel(d.day)}</span><span className="block text-[13px] truncate" style={soft}>{n ? names(d.yes, seats, me) : "Nobody yet"}</span></span>
                  <span className="relative shrink-0 text-[13.5px] font-semibold tabular-nums" style={d === best && n > 1 ? { color: "var(--accent-ink)" } : faint}>{n === seats.length && n > 1 ? "Everyone" : `${n} of ${seats.length}`}</span>
                </button>
                {d.canRemove && <button type="button" disabled={state.busy} onClick={() => state.change("dates", { do: "undate", id: d.id })} aria-label={`Take ${dayLabel(d.day)} off`} className="shrink-0 w-10 h-10 grid place-items-center rounded-full" style={faint}><X className="w-4 h-4" /></button>}
              </li>
            );
          })}
        </ul>
      )}
      {plan.dates.length < MAX_DATES && (
        <form className="mt-4 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (day && await state.change("dates", { do: "offer", day })) setDay(""); }}>
          <input type="date" required min={plan.today} value={day} onChange={(e) => setDay(e.target.value)} aria-label="Suggest a start day" className={`${field} flex-1 min-w-0`} style={fieldStyle} />
          <button type="submit" disabled={state.busy || !day} className={quiet} style={line}><CalendarPlus className="w-4 h-4" />Suggest</button>
        </form>
      )}
      <Oops state={state} at="dates" />
      {runs ? (
        <div className="mt-6 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <h3 className="text-[15px] font-bold mb-3" style={strong}>Made up your minds?</h3>
          <Settle state={state} picks={picks} />
        </div>
      ) : <p className="mt-4 text-[13.5px]" style={faint}>Whoever runs the group sets the final day.</p>}
    </section>
  );
}

/** Things one person can carry for everyone */
export function Packing({ state, me, seats }: Props) {
  const { plan } = state;
  const [item, setItem] = useState("");
  if (!plan?.trip || plan.trip.phase.at === "after") return null;
  const list = plan.packing, packed = list.filter((p) => p.done).length, have = new Set(list.map((p) => p.item.toLowerCase()));
  const ideas = SHARED_KIT.filter((k) => !have.has(k.toLowerCase()));
  const chip = (on: boolean, children: ReactNode, onClick: () => void, label: string) => <button type="button" disabled={state.busy} aria-pressed={on} aria-label={label} onClick={onClick} className="shrink-0 h-9 px-3 rounded-full text-[13px] font-semibold disabled:opacity-60" style={on ? { background: "rgba(255,81,0,0.14)", color: "var(--accent-ink)" } : line}>{children}</button>;
  return (
    <section id="packing" className={`${panel} scroll-mt-24`} style={panelStyle}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold" style={strong}><Backpack className="w-[18px] h-[18px]" style={{ color: "var(--accent-ink)" }} />Shared packing</h2>
        {list.length > 0 && <span className="text-[13px] tabular-nums" style={soft}>{packed} of {list.length} packed</span>}
      </div>
      <p className="text-[14px] mt-1 leading-relaxed" style={soft}>One first-aid kit is plenty. Say who&apos;s bringing what.</p>
      {list.length > 0 && (
        <ul className="mt-4 divide-y" style={{ borderColor: "var(--border-subtle)" }}>
          {list.map((p) => {
            const mine = p.taker === me, who = seats.find((s) => s.id === p.taker)?.name;
            return (
              <li key={p.id} className="flex items-center gap-2 min-h-14 py-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="min-w-0 flex-1"><span className={`block text-[14.5px] break-words ${p.done ? "line-through opacity-70" : ""}`} style={strong}>{p.item}</span>{who && !mine && <span className="block text-[13px]" style={soft}>{who}{p.done ? " has packed it" : "'s bringing it"}</span>}</span>
                {mine && chip(p.done, p.done ? "Packed" : "Pack it", () => state.change("pack", { do: "packed", id: p.id, on: !p.done }), `${p.item}: packed`)}
                {(!p.taker || mine) && chip(mine, mine ? "Mine" : "I'll bring it", () => state.change("pack", { do: "take", id: p.id, on: !mine }), mine ? `Don't bring the ${p.item}` : `Bring the ${p.item}`)}
                {p.canRemove && <button type="button" disabled={state.busy} onClick={() => state.change("pack", { do: "unpack", id: p.id })} aria-label={`Take ${p.item} off the list`} className="shrink-0 w-9 h-9 grid place-items-center rounded-full" style={faint}><X className="w-4 h-4" /></button>}
              </li>
            );
          })}
        </ul>
      )}
      <form className="mt-4 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (item.trim() && await state.change("pack", { do: "pack", items: [item] })) setItem(""); }}>
        <input value={item} onChange={(e) => setItem(e.target.value)} maxLength={MAX_ITEM} aria-label="Add something to the list" placeholder="Camp stove" className={`${field} flex-1 min-w-0`} style={fieldStyle} />
        <button type="submit" disabled={state.busy || !item.trim()} className={quiet} style={line}><Plus className="w-4 h-4" />Add</button>
      </form>
      {ideas.length > 0 && list.length < 4 && <button type="button" disabled={state.busy} onClick={() => state.change("pack", { do: "pack", items: ideas })} className="mt-3 min-h-9 text-left text-[13.5px] font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Add the usual: {ideas.slice(0, 3).join(", ").toLowerCase()} and more</button>}
      <Oops state={state} at="pack" />
    </section>
  );
}
