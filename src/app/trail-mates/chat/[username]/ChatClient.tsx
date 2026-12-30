"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Ban, EllipsisVertical, Loader2, Plus, Send, Trash2, UserMinus, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import PersonFace from "@/components/people/PersonFace";
import AdventurePicker from "@/components/mates/AdventurePicker";
import ReportButton from "@/components/people/ReportButton";
import { joinOlder, MAX_MESSAGE, type AdventureCard, type ChatMessage, type ChatThread } from "@/lib/mates";
import { blockWarning, personHref } from "@/lib/people";
import { endMates, setBlocked } from "@/app/people/actions";
import { SAY } from "@/lib/messages";
import { olderMessages, planTogether, sendMessage, unsend } from "../../actions";

const FAST = 4000, SLOW = 15000, QUIET_AFTER = 2 * 60_000;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function ChatClient({ initial, about, hasAce }: { initial: ChatThread; about: AdventureCard | null; hasAce: boolean }) {
  const router = useRouter();
  const [thread, setThread] = useState(initial);
  const [text, setText] = useState("");
  const [card, setCard] = useState<AdventureCard | null>(about);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsAce, setNeedsAce] = useState(false);
  // Dates are written in the reader's own time, which the server doesn't know
  const [mounted, setMounted] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const [fetching, setFetching] = useState(false);
  // How far the reader was from the end, so older messages open above without moving the page
  const fromEnd = useRef<number | null>(null);
  const [menu, setMenu] = useState<"" | "open" | "remove" | "block">("");
  const { other, mates, messages } = thread;
  const first = other.name.split(/\s+/)[0], newest = messages.at(-1)?.id;

  const load = useCallback(async () => {
    const res = await fetch("/api/mates/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ with: other.username }) }).catch(() => null);
    if (res?.status === 404) { router.replace("/trail-mates/chat"); return; }
    const d = res?.ok ? await res.json().catch(() => null) : null;
    if (!d?.thread) return;
    setThread((t) => { const messages = joinOlder(t.messages, d.thread.messages); return { ...d.thread, messages, more: messages.length > d.thread.messages.length ? t.more : d.thread.more }; });
    if (d.read) window.dispatchEvent(new Event("ttt:mates"));
  }, [other.username, router]);

  // New messages arrive by asking: often while you're talking, less once it goes quiet, never in a hidden tab
  const lastNews = useRef(0);
  useEffect(() => { lastNews.current = Date.now(); }, [newest]);
  useEffect(() => {
    setMounted(true);
    let timer: ReturnType<typeof setTimeout>, live = true;
    const next = () => { timer = setTimeout(async () => { if (!document.hidden) await load(); if (live) next(); }, Date.now() - lastNews.current > QUIET_AFTER ? SLOW : FAST); };
    const back = () => { if (!document.hidden) load(); };
    load(); next();
    document.addEventListener("visibilitychange", back);
    return () => { live = false; clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
  }, [load]);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [newest, mounted]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || (!text.trim() && !card)) return;
    setBusy(true); setError("");
    const res = await sendMessage({ to: other.username, body: text, slug: card?.slug }).catch(() => ({ error: SAY.offline }));
    if (res.error) setError(res.error); else { setText(""); setCard(null); }
    await load();
    setBusy(false);
  }

  async function plan(slug?: string) {
    if (busy) return;
    if (!hasAce) { setNeedsAce(true); return; }
    setBusy(true); setError("");
    const res: { error?: string; code?: string } = await planTogether({ to: other.username, slug }).catch(() => ({ error: SAY.offline }));
    if (res.error) setError(res.error);
    await load();
    setBusy(false);
  }

  async function older() {
    if (fetching || !messages.length) return;
    setFetching(true);
    const res: { error?: string; messages?: ChatMessage[]; more?: boolean } = await olderMessages({ with: other.username, before: messages[0].at }).catch(() => ({ error: SAY.offline }));
    setFetching(false);
    if (res.error) { toast.error(res.error); return; }
    fromEnd.current = list.current ? list.current.scrollHeight - list.current.scrollTop : null;
    setThread((t) => ({ ...t, more: !!res.more, messages: [...(res.messages ?? []).filter((m) => !t.messages.some((x) => x.id === m.id)), ...t.messages] }));
  }
  useLayoutEffect(() => {
    if (fromEnd.current === null || !list.current) return;
    list.current.scrollTop = list.current.scrollHeight - fromEnd.current;
    fromEnd.current = null;
  }, [messages]);

  async function part(how: "remove" | "block") {
    setBusy(true);
    const res = await (how === "block" ? setBlocked(other.username, true) : endMates(thread.mateId!)).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { toast.error(res.error); return; }
    toast.success(how === "block" ? `${first} is blocked. You can undo it on your Trail Mates page.` : `${first} is no longer a Trail Mate.`);
    window.dispatchEvent(new Event("ttt:mates"));
    router.push("/trail-mates/chat");
  }

  async function takeBack(id: string) {
    const res = await unsend(id).catch(() => ({ error: SAY.offline }));
    if (res.error) toast.error(res.error); else setThread((t) => ({ ...t, messages: t.messages.filter((m) => m.id !== id) }));
    load();
  }

  const who = <><PersonFace {...other} size={40} /><span className="min-w-0"><span className="block font-semibold text-[15.5px] truncate" style={{ color: "var(--text-primary)" }}>{other.name}</span><span className="block text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>@{other.username}</span></span></>;
  return (
    <main className="fixed inset-x-0 top-16 lg:top-20 bottom-0 max-w-3xl mx-auto px-4 lg:px-8 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pb-6 flex flex-col">
      <header className="shrink-0 flex items-center gap-2 py-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <Link href="/trail-mates/chat" aria-label="All chats" className="shrink-0 w-10 h-10 -ml-2 grid place-items-center rounded-full" style={{ color: "var(--text-secondary)" }}><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="min-w-0 flex-1 font-sans tracking-normal" style={{ fontFamily: "var(--font-sans, inherit)" }}>{thread.open ? <Link href={personHref(other.username)} className="flex items-center gap-3 min-w-0">{who}</Link> : <span className="flex items-center gap-3 min-w-0">{who}</span>}</h1>
        {mates && <button type="button" onClick={() => plan()} disabled={busy} className="shrink-0 inline-flex items-center gap-2 h-10 px-3.5 rounded-full text-[13px] font-semibold disabled:opacity-60" style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}><UsersRound className="w-4 h-4" /><span className="hidden sm:inline">Plan a trip together</span><span className="sm:hidden">Plan</span></button>}
        <div className="relative shrink-0" onKeyDown={(e) => { if (e.key === "Escape") setMenu(""); }}>
          <button type="button" onClick={() => setMenu(menu ? "" : "open")} aria-expanded={menu === "open"} aria-label={`More about this chat with ${first}`} className="w-10 h-10 -mr-2 grid place-items-center rounded-full" style={{ color: "var(--text-secondary)" }}><EllipsisVertical className="w-5 h-5" /></button>
          {menu === "open" && (
            <>
              <button type="button" tabIndex={-1} aria-hidden onClick={() => setMenu("")} className="fixed inset-0 z-10 cursor-default" />
              <ul className="absolute right-0 top-11 z-20 w-56 rounded-2xl p-1.5 shadow-xl text-[14px] font-semibold" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
                {thread.mateId && <li><button type="button" onClick={() => setMenu("remove")} className="w-full flex items-center gap-2.5 h-11 px-3 rounded-xl hover:bg-[var(--bg-card-hover)]"><UserMinus className="w-4 h-4" />Remove from mates</button></li>}
                <li><button type="button" onClick={() => setMenu("block")} className="w-full flex items-center gap-2.5 h-11 px-3 rounded-xl text-red-500 hover:bg-[var(--bg-card-hover)]"><Ban className="w-4 h-4" />Block {first}</button></li>
              </ul>
            </>
          )}
        </div>
      </header>

      {(menu === "remove" || menu === "block") && (
        <div role="alertdialog" aria-label="Are you sure?" className="shrink-0 mt-3 rounded-2xl p-4 text-[14px] leading-relaxed" style={{ background: "var(--bg-card)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
          <p>{menu === "block" ? blockWarning(first) : `Remove ${first} from your Trail Mates? This chat closes, and you both keep what's in it.`}</p>
          <div className="flex gap-2 mt-3">
            <button type="button" disabled={busy} onClick={() => part(menu)} className="h-10 px-4 rounded-full bg-red-600 text-white text-[13.5px] font-semibold disabled:opacity-60">{menu === "block" ? "Block" : "Remove"}</button>
            <button type="button" onClick={() => setMenu("")} className="h-10 px-4 rounded-full text-[13.5px] font-semibold" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>Keep</button>
          </div>
        </div>
      )}

      <div ref={list} role="log" aria-label={`Chat with ${other.name}`} tabIndex={0} className="flex-1 min-h-0 overflow-y-auto py-5 space-y-2.5 outline-none">
        {!messages.length && <p className="text-center text-[14px] pt-10 max-w-xs mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>You and {first} are Trail Mates. Ask about their last trek, or share one you&apos;re eyeing.</p>}
        {thread.more && <button type="button" onClick={older} disabled={fetching} className="mx-auto flex items-center gap-2 h-10 px-4 rounded-full text-[13px] font-semibold disabled:opacity-60" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>{fetching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Show older messages</button>}
        {mounted && messages.map((m, n) => (
          <div key={m.id}>
            {(n === 0 || day(messages[n - 1].at) !== day(m.at)) && <p className="text-center text-[12px] py-3" style={{ color: "var(--text-tertiary)" }}>{day(m.at)}</p>}
            <Bubble m={m} onDelete={() => takeBack(m.id)} onPlan={mates ? plan : undefined} busy={busy} />
          </div>
        ))}
      </div>

      {error && <p role="alert" className="shrink-0 text-[13.5px] text-red-500 pb-2">{error}</p>}
      {needsAce && <p role="status" className="shrink-0 text-[13.5px] leading-relaxed pb-2" style={{ color: "var(--text-secondary)" }}>A plan compares what you&apos;re both ready for, so <Link href="/matchmaker" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>take the Adventure Matchmaker</Link> first.</p>}
      {!mates ? (
        <p className="shrink-0 rounded-2xl px-4 py-3 text-[14px]" style={{ background: "var(--bg-card)", color: "var(--text-secondary)" }}>You two aren&apos;t Trail Mates any more, so this chat is closed.</p>
      ) : (
        <form onSubmit={send} className="shrink-0 rounded-3xl p-2" style={{ background: "var(--bg-card)", border: "1px solid var(--border-default)" }}>
          {picking && <AdventurePicker onPick={(a) => { setCard(a); setPicking(false); }} onClose={() => setPicking(false)} />}
          {card && (
            <div className="flex items-center gap-3 p-2 mb-1">
              <span className="relative w-14 h-11 rounded-lg overflow-hidden shrink-0"><Image src={card.image} alt="" fill sizes="56px" className="object-cover" /></span>
              <span className="min-w-0 flex-1 text-[14px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>{card.name}</span>
              <button type="button" onClick={() => setCard(null)} aria-label="Don't share this adventure" className="w-9 h-9 grid place-items-center rounded-full" style={{ color: "var(--text-secondary)" }}><X className="w-4 h-4" /></button>
            </div>
          )}
          <div className="flex items-end gap-1">
            <button type="button" onClick={() => setPicking((p) => !p)} aria-label="Share an adventure" aria-expanded={picking} title="Share an adventure" className="shrink-0 w-11 h-11 grid place-items-center rounded-full" style={{ color: "var(--accent-ink)" }}><Plus className={`w-5 h-5 transition-transform ${picking ? "rotate-45" : ""}`} /></button>
            <textarea value={text} onChange={(e) => { setText(e.target.value); setError(""); }} maxLength={MAX_MESSAGE} rows={Math.min(5, Math.max(1, text.split("\n").length))} aria-label={`Message ${first}`} placeholder={`Message ${first}`}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) { e.preventDefault(); send(); } }}
              className="flex-1 min-w-0 resize-none bg-transparent px-1 py-2.5 text-[16px] sm:text-[14.5px] leading-6 outline-none" style={{ color: "var(--text-primary)" }} />
            <button type="submit" disabled={busy || (!text.trim() && !card)} aria-label="Send" className="shrink-0 w-11 h-11 grid place-items-center rounded-full text-[#1c1814] disabled:opacity-40" style={{ background: "#ff5100" }}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
          </div>
        </form>
      )}
    </main>
  );
}

function Bubble({ m, onDelete, onPlan, busy }: { m: ChatMessage; onDelete: () => void; onPlan?: (slug: string) => void; busy: boolean }) {
  const [sure, setSure] = useState(false);
  const box = "rounded-2xl overflow-hidden max-w-[82%] sm:max-w-[70%]";
  const look = m.mine ? { background: "rgba(255,81,0,0.16)", color: "var(--text-primary)" } : { background: "var(--bg-card)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" };
  return (
    <div className={`group flex items-end gap-1 ${m.mine ? "flex-row-reverse" : ""}`}>
      <div className={box} style={look}>
        {m.adventure && (
          <div className="w-64 max-w-full">
            <Link href={`/experiences/${m.adventure.slug}`} className="block">
              <span className="relative block aspect-[16/9]"><Image src={m.adventure.image} alt="" fill sizes="256px" className="object-cover" /></span>
              <span className="block px-3.5 pt-3"><span className="block font-semibold text-[14.5px] leading-snug">{m.adventure.name}</span><span className="block text-[12.5px] mt-0.5" style={{ color: "var(--text-secondary)" }}>{m.adventure.line}</span></span>
            </Link>
            <div className="px-3.5 pt-2 pb-3">{onPlan && <button type="button" disabled={busy} onClick={() => onPlan(m.adventure!.slug)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold text-[#1c1814] disabled:opacity-60" style={{ background: "#ff5100" }}><UsersRound className="w-3.5 h-3.5" />Plan this together</button>}</div>
          </div>
        )}
        {m.kind === "adventure" && !m.adventure && <p className="px-4 py-3 text-[14px]" style={{ color: "var(--text-secondary)" }}>An adventure that&apos;s no longer on the site</p>}
        {m.kind === "group" && (
          <div className="px-4 py-3.5">
            <p className="flex items-center gap-2 font-semibold text-[14.5px]"><UsersRound className="w-4 h-4 shrink-0" style={{ color: "var(--accent-ink)" }} />{m.group ? m.group.name : "A group that's been closed"}</p>
            {m.group && <><p className="text-[13px] mt-1" style={{ color: "var(--text-secondary)" }}>{m.group.people === 1 ? "1 person in so far" : `${m.group.people} people in`}. See what everyone&apos;s ready for, and vote.</p>
              <Link href={`/matchmaker/group/${m.group.code}`} className="mt-3 inline-flex items-center h-9 px-3.5 rounded-full text-[13px] font-semibold text-[#1c1814]" style={{ background: "#ff5100" }}>{m.group.joined ? "Open the group" : "Join the group"}</Link></>}
          </div>
        )}
        {m.body && <p className="px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">{m.body}</p>}
        <p className="px-4 pb-2 text-[11px]" style={{ color: "var(--text-tertiary)" }}>{time(m.at)}</p>
      </div>
      {m.mine ? (sure ? (
        <span className="flex items-center gap-1 text-[12.5px]"><button type="button" onClick={onDelete} className="h-9 px-3 rounded-full bg-red-600 text-white font-semibold">Delete</button><button type="button" onClick={() => setSure(false)} className="h-9 px-3 rounded-full" style={{ color: "var(--text-secondary)" }}>Keep</button></span>
      ) : <button type="button" onClick={() => setSure(true)} aria-label="Delete this message" title="Delete for both of you" className="w-9 h-9 shrink-0 grid place-items-center rounded-full opacity-50 hover:opacity-100 focus-visible:opacity-100" style={{ color: "var(--text-secondary)" }}><Trash2 className="w-3.5 h-3.5" /></button>)
        : <ReportButton kind="message" target={m.id} className="!opacity-50 hover:!opacity-100" />}
    </div>
  );
}
