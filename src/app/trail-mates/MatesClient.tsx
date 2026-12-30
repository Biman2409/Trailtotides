"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, UserMinus, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import AdultTick from "@/components/people/AdultTick";
import PersonFace from "@/components/people/PersonFace";
import ReportButton from "@/components/people/ReportButton";
import { answerRequest, endMates, setBlocked } from "@/app/people/actions";
import { chatHref, planHref, type MateExtra } from "@/lib/mates";
import { ADULTS_ONLY, personHref } from "@/lib/people";
import type { MateCard, MateLists } from "@/lib/peopleServer";
import { timeAgo } from "@/lib/community";
import { announceEarned } from "@/lib/awardXP";
import { SAY } from "@/lib/messages";

const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const btn = "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full text-[13.5px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", color: "var(--text-secondary)" };

/** `children`: ways to find more people. First on the page while there's nobody, after your mates once there is. */
export default function MatesClient({ lists, extras, isPrivate, adult, children }: { lists: MateLists; extras: Record<string, MateExtra>; isPrivate: boolean; /** They've already said they're 18 or over */ adult: boolean; children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [over18, setOver18] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const { received, sent, mates, blocked } = lists;

  async function run(id: string, fn: () => Promise<{ error?: string }>, done: string) {
    setBusy(id);
    const res = await fn().catch(() => ({ error: SAY.offline }));
    setBusy(null); setRemoving(null);
    if (res.error) toast.error(res.error); else { toast.success(done); announceEarned(); }
    router.refresh();
    window.dispatchEvent(new Event("ttt:mates"));
  }

  return (
    <div className="space-y-10">
      {isPrivate && (
        <p className="rounded-2xl px-4 py-3 text-[14px] leading-relaxed" style={{ ...card, color: "var(--text-secondary)" }}>
          Your profile is private, so nobody can open it, mates included.{" "}
          <Link href="/settings#privacy" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Open it up in Settings</Link>
        </p>
      )}

      {received.length > 0 && (
        <Group title="Waiting for you" n={received.length}>
          {!adult && <li><AdultTick checked={over18} onChange={setOver18} /></li>}
          {received.map((p) => (
            <Row key={p.id} p={p} sub={timeAgo(p.since)}>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy === p.id} onClick={() => !adult && !over18 ? toast.error(ADULTS_ONLY) : run(p.id, () => answerRequest(p.id, true, over18 || undefined), `You and ${p.name} are Trail Mates.`)} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}><Check className="w-4 h-4" />Accept</button>
                <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => answerRequest(p.id, false), "Request declined. They won't be told.")} className={btn} style={line}><X className="w-4 h-4" />Decline</button>
                <ReportButton kind="request" target={p.id} />
              </div>
            </Row>
          ))}
        </Group>
      )}

      <Group title="Your Trail Mates" n={mates.length} wide={mates.length > 0}>
        {mates.length ? mates.map((p) => (
          <Mate key={p.id} p={p} x={extras[p.username]}>
            {removing === p.id ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => endMates(p.id), `${p.name} is no longer a Trail Mate.`)} className={`${btn} bg-red-600 text-white`}>Remove {p.name.split(/\s+/)[0]}</button>
                <button type="button" onClick={() => setRemoving(null)} className={btn} style={line}>Keep</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {p.username && <><Link href={chatHref(p.username)} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}><MessageCircle className="w-4 h-4" />Message</Link>
                  <Link href={planHref(p.username)} className={btn} style={{ ...line, color: "var(--text-primary)" }}><UsersRound className="w-4 h-4" />Plan a trip</Link></>}
                <button type="button" onClick={() => setRemoving(p.id)} aria-label={`Remove ${p.name}`} title="Remove" className="w-10 h-10 ml-auto grid place-items-center rounded-full hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-tertiary)" }}><UserMinus className="w-4 h-4" /></button>
              </div>
            )}
          </Mate>
        )) : (
          <li className="rounded-2xl p-8 text-center" style={card}>
            <UsersRound className="w-7 h-7 mx-auto mb-3" style={{ color: "var(--accent-ink)" }} />
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>No Trail Mates yet</p>
            <p className="text-[14px] mt-1 max-w-sm mx-auto" style={{ color: "var(--text-secondary)" }}>Send a friend your link, or look someone up by name. You can also tap any underlined name on a review or photo.</p>
          </li>
        )}
      </Group>

      {children}

      {sent.length > 0 && (
        <Group title="Requests you sent" n={sent.length}>
          {sent.map((p) => (
            <Row key={p.id} p={p} sub={`sent ${timeAgo(p.since)}`}>
              <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => endMates(p.id), "Request taken back.")} className={btn} style={line}>Take it back</button>
            </Row>
          ))}
        </Group>
      )}

      {blocked.length > 0 && (
        <Group title="Blocked" n={blocked.length}>
          {blocked.map((p) => (
            <li key={p.username} className="rounded-2xl p-4 flex items-center justify-between gap-3" style={card}>
              <span className="min-w-0 truncate text-[14.5px]" style={{ color: "var(--text-primary)" }}>{p.name} <span style={{ color: "var(--text-tertiary)" }}>@{p.username}</span></span>
              <button type="button" disabled={busy === p.username} onClick={() => run(p.username, () => setBlocked(p.username, false), `${p.name} is unblocked.`)} className={btn} style={line}>Unblock</button>
            </li>
          ))}
        </Group>
      )}
    </div>
  );
}

function Group({ title, n, wide, children }: { title: string; n: number; wide?: boolean; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-bold tracking-tight mb-4" style={{ color: "var(--text-primary)" }}>{title} <span className="font-normal tabular-nums" style={{ color: "var(--text-tertiary)" }}>{n}</span></h2>
      <ul className={wide ? "grid md:grid-cols-2 gap-4" : "space-y-3"}>{children}</ul>
    </section>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A mate, with what you know about them and what you could do next */
function Mate({ p, x, children }: { p: MateCard; x?: MateExtra; children: ReactNode }) {
  const facts = x ? [x.done ? count(x.done, "adventure done", "adventures done") : "", x.both ? `${x.both} you've both done` : ""].filter(Boolean) : [];
  const who = (
    <>
      <PersonFace name={p.name} avatarId={p.avatarId} avatarUrl={p.avatarUrl} size={56} />
      <span className="min-w-0">
        <span className={`block font-semibold text-[17px] leading-snug truncate ${p.open ? "underline decoration-[#ff5100]/40 underline-offset-[3px]" : ""}`} style={{ color: "var(--text-primary)" }}>{p.name}</span>
        <span className="block text-[13.5px] truncate" style={{ color: "var(--text-tertiary)" }}>{x?.rank ? <><span className="font-semibold" style={{ color: "var(--accent-ink)" }}>{x.rank}</span> · </> : ""}@{p.username}</span>
      </span>
    </>
  );
  return (
    <li className="rounded-2xl p-5 flex flex-col gap-4" style={card}>
      {p.open ? <Link href={personHref(p.username)} className="flex items-center gap-3.5 min-w-0">{who}</Link> : <div className="flex items-center gap-3.5 min-w-0">{who}</div>}
      <p className="text-[14px]" style={{ color: "var(--text-secondary)" }}>{!p.open ? "Their profile is private" : facts.length ? facts.join(" · ") : `Trail Mates since ${new Date(p.since).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}`}</p>
      {x?.wish && (
        <Link href={planHref(p.username, x.wish.slug)} className="flex items-center gap-3 rounded-xl p-2 hover:brightness-110" style={{ background: "rgba(255,81,0,0.08)" }}>
          <span className="relative w-16 h-12 rounded-lg overflow-hidden shrink-0"><Image src={x.wish.image} alt="" fill sizes="64px" className="object-cover" /></span>
          <span className="min-w-0 text-[13.5px] leading-snug" style={{ color: "var(--text-secondary)" }}>You both want to do <b style={{ color: "var(--text-primary)" }}>{x.wish.name}</b>. <span className="font-semibold" style={{ color: "var(--accent-ink)" }}>Plan it</span></span>
        </Link>
      )}
      <div className="mt-auto">{children}</div>
    </li>
  );
}

function Row({ p, sub, children }: { p: MateCard; sub: string; children: ReactNode }) {
  const who = (
    <>
      <PersonFace name={p.name} avatarId={p.avatarId} avatarUrl={p.avatarUrl} size={44} />
      <span className="min-w-0">
        <span className={`block font-semibold text-[15px] truncate ${p.open ? "underline decoration-[#ff5100]/40 underline-offset-[3px]" : ""}`} style={{ color: "var(--text-primary)" }}>{p.name}</span>
        <span className="block text-[13px] truncate" style={{ color: "var(--text-tertiary)" }}>@{p.username} · {sub}</span>
      </span>
    </>
  );
  return (
    <li className="rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4" style={card}>
      <div className="flex-1 min-w-0">
        {p.open ? <Link href={personHref(p.username)} className="flex items-center gap-3 min-w-0">{who}</Link> : <div className="flex items-center gap-3 min-w-0">{who}</div>}
        {p.note && <p className="mt-2 text-[14px] leading-relaxed break-words" style={{ color: "var(--text-secondary)" }}>&ldquo;{p.note}&rdquo;</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}
