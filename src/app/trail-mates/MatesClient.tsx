"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import PersonFace from "@/components/people/PersonFace";
import ReportButton from "@/components/people/ReportButton";
import { answerRequest, endMates, setBlocked } from "@/app/people/actions";
import { chatHref } from "@/lib/mates";
import { personHref } from "@/lib/people";
import type { MateCard, MateLists } from "@/lib/peopleServer";
import { timeAgo } from "@/lib/community";
import { SAY } from "@/lib/messages";

const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const btn = "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full text-[13.5px] font-semibold disabled:opacity-60";
const line = { border: "1px solid var(--border-default)", color: "var(--text-secondary)" };

export default function MatesClient({ lists, isPrivate }: { lists: MateLists; isPrivate: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const { received, sent, mates, blocked } = lists;

  async function run(id: string, fn: () => Promise<{ error?: string }>, done: string) {
    setBusy(id);
    const res = await fn().catch(() => ({ error: SAY.offline }));
    setBusy(null); setRemoving(null);
    if (res.error) toast.error(res.error); else toast.success(done);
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
          {received.map((p) => (
            <Row key={p.id} p={p} sub={timeAgo(p.since)}>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => answerRequest(p.id, true), `You and ${p.name} are Trail Mates.`)} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}><Check className="w-4 h-4" />Accept</button>
                <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => answerRequest(p.id, false), "Request declined. They won't be told.")} className={btn} style={line}><X className="w-4 h-4" />Decline</button>
                <ReportButton kind="request" target={p.id} />
              </div>
            </Row>
          ))}
        </Group>
      )}

      <Group title="Your Trail Mates" n={mates.length}>
        {mates.length ? mates.map((p) => (
          <Row key={p.id} p={p} sub={p.open ? `mates since ${new Date(p.since).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}` : "private profile"}>
            {removing === p.id ? (
              <div className="flex gap-2">
                <button type="button" disabled={busy === p.id} onClick={() => run(p.id, () => endMates(p.id), `${p.name} is no longer a Trail Mate.`)} className={`${btn} bg-red-600 text-white`}>Remove {p.name.split(/\s+/)[0]}</button>
                <button type="button" onClick={() => setRemoving(null)} className={btn} style={line}>Keep</button>
              </div>
            ) : (
              <div className="flex gap-2">
                {p.username && <Link href={chatHref(p.username)} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}><MessageCircle className="w-4 h-4" />Message</Link>}
                <button type="button" onClick={() => setRemoving(p.id)} className={btn} style={line}>Remove</button>
              </div>
            )}
          </Row>
        )) : (
          <div className="rounded-2xl p-8 text-center" style={card}>
            <UsersRound className="w-7 h-7 mx-auto mb-3" style={{ color: "var(--accent-ink)" }} />
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>No Trail Mates yet</p>
            <p className="text-[14px] mt-1 max-w-sm mx-auto" style={{ color: "var(--text-secondary)" }}>Read the reviews on a trek you love. When a name is underlined, tap it to say hello.</p>
            <Link href="/explore" className={`${btn} mt-4 text-[#1c1814]`} style={{ background: "#ff5100" }}>Explore adventures</Link>
          </div>
        )}
      </Group>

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

function Group({ title, n, children }: { title: string; n: number; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-bold text-[15px] mb-3" style={{ color: "var(--text-primary)" }}>{title} <span className="font-normal tabular-nums" style={{ color: "var(--text-tertiary)" }}>{n}</span></h2>
      <ul className="space-y-3">{children}</ul>
    </section>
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
