"use client";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { loadTripLog, changeTripLog } from "@/app/triplog/actions";
import type { TripEntry } from "@/app/triplog/actions";
import { toast } from "sonner";
import { takeAfterSignIn } from "@/lib/afterSignIn";
import { awardXP, revokeXP } from "@/lib/awardXP";

export type { TripEntry };

interface TripLogCtx {
  log: TripEntry[];
  isDone: (slug: string) => boolean;
  /** Both are false when the change couldn't be saved (and was undone) */
  markDone: (slug: string, date?: string, note?: string) => Promise<boolean>;
  unmark: (slug: string) => Promise<boolean>;
  loading: boolean;
}

const TripLogContext = createContext<TripLogCtx>({
  log: [],
  isDone: () => false,
  markDone: async () => false,
  unmark: async () => false,
  loading: true,
});

export function useTripLog() { return useContext(TripLogContext); }

const today = () => new Date().toISOString().slice(0, 10);

const LS_KEY = "ttt_trip_log";
function lsGet(): TripEntry[] { try { const r = localStorage.getItem(LS_KEY); return r ? JSON.parse(r) : []; } catch { return []; } }
function lsSet(e: TripEntry[]) { try { localStorage.setItem(LS_KEY, JSON.stringify(e)); } catch {} }

export function TripLogProvider({ children }: { children: React.ReactNode }) {
  const [log, setLog] = useState<TripEntry[]>([]);
  const logRef = useRef<TripEntry[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Keep ref in sync so callbacks can read latest log without stale closure
  useEffect(() => { logRef.current = log; }, [log]);

  useEffect(() => {
    const supabase = createClient();
    async function init(uid: string | null) {
      setUserId(uid);
      if (uid) {
        const remote = await loadTripLog().catch(() => null);
        const local = lsGet();
        // The trip they ticked just before logging in
        const waiting = takeAfterSignIn("done");
        const add = waiting ? [...local, { slug: waiting, date: today() }] : local;
        const fresh = add.filter(e => !remote?.some(r => r.slug === e.slug));
        setLog([...(remote ?? []), ...local.filter(e => !remote?.some(r => r.slug === e.slug))]);
        const next = remote && fresh.length > 0 ? await changeTripLog(fresh).catch(() => null) : remote;
        if (next) { setLog(next); localStorage.removeItem(LS_KEY); }
        if (waiting && next) {
          toast.success("Done and dusted. It's in your log.");
          if (fresh.some(e => e.slug === waiting)) awardXP("trip_log", waiting);
        } else if (waiting) toast.error("That one didn't make it into your log. Tap Done again.");
      } else {
        setLog(lsGet());
      }
      setLoading(false);
    }
    // Fires once with the stored session, then on every sign-in or out. The session is read locally,
    // so a weak connection doesn't make a member look signed out; the server checks it on every save.
    // Run after the callback returns: Supabase holds its lock until then.
    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      setLoading(true);
      setTimeout(() => init(session?.user?.id ?? null), 0);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const markDone = useCallback(async (slug: string, date?: string, note?: string) => {
    const entry: TripEntry = { slug, date: date ?? today(), note };
    const current = logRef.current;
    const isNew = !current.find(e => e.slug === slug);
    const next = isNew ? [...current, entry] : current.map(e => e.slug === slug ? entry : e);
    setLog(next);
    if (!userId) { lsSet(next); return true; }
    // Saved before the XP call, which checks badges against the saved log
    if (!(await changeTripLog([entry]).catch(() => null))) { setLog(current); return false; }
    if (isNew) awardXP("trip_log", slug);
    return true;
  }, [userId]);

  const unmark = useCallback(async (slug: string) => {
    const current = logRef.current;
    const next = current.filter(e => e.slug !== slug);
    setLog(next);
    if (!userId) { lsSet(next); return true; }
    if (!(await changeTripLog([], [slug]).catch(() => null))) { setLog(current); return false; }
    revokeXP("trip_log", slug);
    return true;
  }, [userId]);

  return (
    <TripLogContext.Provider value={{ log, isDone: s => log.some(e => e.slug === s), markDone, unmark, loading }}>
      {children}
    </TripLogContext.Provider>
  );
}
