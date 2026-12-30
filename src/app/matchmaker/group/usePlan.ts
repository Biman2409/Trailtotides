"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { joinOlder } from "@/lib/mates";
import { SAY } from "@/lib/messages";
import type { GroupPlan } from "@/lib/trips";

const EVERY = 12_000;

/** The group's plan: loaded once, kept fresh while the page is on screen, and changed one thing at a time */
export function usePlan(code: string) {
  const [plan, setPlan] = useState<GroupPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ at: string; text: string } | null>(null);
  const url = `/api/match-groups/${code}/plan`;
  // An answer that was on its way when something changed is out of date by the time it lands
  const turn = useRef(0);
  const keep = useCallback((next: GroupPlan) => setPlan((had) => {
    if (!had) return next;
    const messages = joinOlder(had.chat.messages, next.chat.messages);
    return { ...next, chat: { ...next.chat, messages, more: messages.length > next.chat.messages.length ? had.chat.more : next.chat.more } };
  }), []);

  const load = useCallback(async () => {
    const mine = turn.current;
    const d = await fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (mine !== turn.current) return;
    if (d?.plan) { keep(d.plan); setFailed(false); } else setFailed(true);
  }, [url, keep]);

  useEffect(() => {
    load();
    const tick = () => { if (!document.hidden) load(); };
    const t = setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  /** Makes a change. `at` is the part of the page that shows what went wrong. */
  const change = useCallback(async (at: string, body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true); setError(null);
    turn.current++;
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    turn.current++;
    setBusy(false);
    if (!res?.ok || !d?.plan) { setError({ at, text: d?.error ?? (res ? SAY.oops : SAY.offline) }); return false; }
    if (body.do === "unsay") setPlan((p) => p && { ...p, chat: { ...p.chat, messages: p.chat.messages.filter((m) => m.id !== body.id) } });
    keep(d.plan);
    return true;
  }, [url, keep]);

  const seen = useCallback(() => {
    setPlan((p) => p && { ...p, chat: { ...p.chat, unread: 0 } });
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"do":"seen"}' }).then(() => window.dispatchEvent(new Event("ttt:mates"))).catch(() => {});
  }, [url]);

  const older = useCallback(async (before: string) => {
    const d = await fetch(`${url}?before=${encodeURIComponent(before)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!d?.messages) { setError({ at: "chat", text: SAY.offline }); return; }
    setPlan((p) => p && { ...p, chat: { ...p.chat, more: d.more, messages: [...d.messages.filter((m: { id: string }) => !p.chat.messages.some((x) => x.id === m.id)), ...p.chat.messages] } });
  }, [url]);

  return { plan, failed, busy, error, load, change, seen, older };
}
export type PlanState = ReturnType<typeof usePlan>;
