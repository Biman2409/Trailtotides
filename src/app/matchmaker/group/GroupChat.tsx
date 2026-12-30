"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2, MessagesSquare, Send, Trash2 } from "lucide-react";
import AdultTick from "@/components/people/AdultTick";
import ReportButton from "@/components/people/ReportButton";
import { MAX_MESSAGE } from "@/lib/mates";
import { ADULTS_ONLY } from "@/lib/people";
import type { PlanState } from "./usePlan";
import type { Seat } from "./TripPlan";

const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" }, faint = { color: "var(--text-tertiary)" };
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Everyone in the group, in one place. For people who've said they're 18 or over, like any other chat here. */
export default function GroupChat({ state, me, seats, colors }: { state: PlanState; me: string; seats: Seat[]; colors: string[] }) {
  const { plan, seen } = state;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [over18, setOver18] = useState(false);
  const [sure, setSure] = useState<string | null>(null);
  const [tick, setTick] = useState("");
  const box = useRef<HTMLElement>(null), list = useRef<HTMLDivElement>(null), fromEnd = useRef<number | null>(null);
  const messages = plan?.chat.messages ?? [], newest = messages.at(-1)?.id, open = plan?.chat.open, unread = plan?.chat.unread ?? 0;

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [newest, open]);
  useLayoutEffect(() => {
    if (fromEnd.current === null || !list.current) return;
    list.current.scrollTop = list.current.scrollHeight - fromEnd.current;
    fromEnd.current = null;
  }, [messages.length]);
  // Read once it's really on screen, not just further down the page
  useEffect(() => {
    if (!unread || !list.current) return;
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting && !document.hidden) seen(); }, { threshold: 0.4 });
    eye.observe(list.current);
    return () => eye.disconnect();
  }, [unread, seen]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    if (await state.change("chat", { do: "say", body: text })) setText("");
    setSending(false);
  }
  async function older() {
    setFetching(true);
    fromEnd.current = list.current ? list.current.scrollHeight - list.current.scrollTop : null;
    await state.older(messages[0].at);
    setFetching(false);
  }

  return (
    <section ref={box} id="chat" className="rounded-[24px] border p-5 sm:p-6 scroll-mt-24 flex flex-col" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
      <h2 className="flex items-center gap-2 text-lg font-bold" style={strong}><MessagesSquare className="w-[18px] h-[18px]" style={{ color: "var(--accent-ink)" }} />Group chat{unread > 0 && <span className="min-w-6 h-6 px-2 rounded-full bg-[#ff5100] text-[#1c1814] text-[12px] font-bold grid place-items-center">{unread} new</span>}</h2>
      {!plan ? <div className="mt-4 h-40 rounded-2xl animate-pulse" style={{ background: "var(--bg-card)" }} /> : !open ? (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (!over18) { setTick(ADULTS_ONLY); return; } state.change("chat", { do: "adult" }); }}>
          <p className="text-[14px] leading-relaxed" style={soft}>Sort out the details with everyone in the group. Chats are for adults, so tell us first.</p>
          <AdultTick checked={over18} onChange={(on) => { setOver18(on); setTick(""); }} />
          <button type="submit" disabled={state.busy} className="h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814] bg-[#ff5100] disabled:opacity-60">Open the chat</button>
          {tick && <p role="alert" className="text-[13.5px] text-red-500">{tick}</p>}
        </form>
      ) : (
        <>
          <div ref={list} role="log" aria-label="Group chat" tabIndex={0} className="mt-3 h-72 overflow-y-auto space-y-3 pr-1 outline-none">
            {plan.chat.more && <button type="button" onClick={older} disabled={fetching} className="mx-auto flex items-center gap-2 h-9 px-4 rounded-full text-[13px] font-semibold" style={{ border: "1px solid var(--border-default)", ...soft }}>{fetching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Show older messages</button>}
            {!messages.length && <p className="pt-16 text-center text-[14px] max-w-[260px] mx-auto leading-relaxed" style={soft}>Who&apos;s booking the train, and who&apos;s bringing the chai? Start here.</p>}
            {messages.map((m) => {
              const seat = seats.findIndex((s) => s.id === m.from), mine = m.from === me;
              return (
                <div key={m.id} className={`flex items-end gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                  <div className="max-w-[84%] rounded-2xl px-3.5 py-2.5" style={mine ? { background: "rgba(255,81,0,0.16)" } : { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
                    {!mine && <p className="text-[12.5px] font-semibold" style={seat < 0 ? faint : { color: `color-mix(in srgb, ${colors[seat % colors.length]} 65%, var(--text-primary))` }}>{seats[seat]?.name ?? "Someone who's left"}</p>}
                    <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words" style={strong}>{m.body}</p>
                    <p className="text-[11.5px] mt-0.5" style={faint}>{when(m.at)}</p>
                  </div>
                  {!mine ? <ReportButton kind="group_message" target={m.id} className="!opacity-50 hover:!opacity-100" /> : sure === m.id ? (
                    <span className="flex items-center text-[12.5px]"><button type="button" onClick={() => { setSure(null); state.change("chat", { do: "unsay", id: m.id }); }} className="h-9 px-3 rounded-full bg-red-600 text-white font-semibold">Delete</button><button type="button" onClick={() => setSure(null)} className="h-9 px-2.5" style={soft}>Keep</button></span>
                  ) : <button type="button" onClick={() => setSure(m.id)} aria-label="Delete this message" className="shrink-0 w-9 h-9 grid place-items-center rounded-full opacity-50 hover:opacity-100 focus-visible:opacity-100" style={soft}><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              );
            })}
          </div>
          <form onSubmit={send} className="mt-3 flex items-end gap-1 rounded-3xl p-1.5" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)" }}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_MESSAGE} rows={Math.min(4, Math.max(1, text.split("\n").length))} aria-label="Message the group" placeholder="Message the group"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) { e.preventDefault(); send(); } }}
              className="flex-1 min-w-0 resize-none bg-transparent px-3 py-2.5 text-[16px] sm:text-[14.5px] leading-6 outline-none" style={strong} />
            <button type="submit" disabled={sending || !text.trim()} aria-label="Send" className="shrink-0 w-11 h-11 grid place-items-center rounded-full text-[#1c1814] bg-[#ff5100] disabled:opacity-40">{sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
          </form>
        </>
      )}
      {state.error?.at === "chat" && <p role="alert" className="mt-2 text-[13.5px] text-red-500">{state.error.text}</p>}
    </section>
  );
}
