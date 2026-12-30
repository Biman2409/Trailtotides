"use client";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { loadTripLog, changeTripLog } from "@/app/triplog/actions";
import { todayHere, type Trip } from "@/lib/userLists";
import { toast } from "sonner";
import { takeAfterSignIn } from "@/lib/afterSignIn";
import { announceEarned, xpChanged } from "@/lib/awardXP";

interface TripLogCtx {
  log: Trip[];
  isDone: (slug: string) => boolean;
  /** Without a date, a new trip is dated today and one that's there already keeps its own.
   *  Both are false when the change couldn't be saved (and was undone). */
  markDone: (slug: string, date?: string) => Promise<boolean>;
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

/** What we say when a trip goes in: it's dated today, which is often not the day they did it */
export const LOGGED = {
  title: "Done and dusted. It's in your log.",
  options: { description: "Dated today. Did it earlier? Give it the right day.", duration: 6000, action: { label: "Set date", onClick: () => { window.location.href = "/profile#trips"; } } },
};

const LS_KEY = "ttt_trip_log";
function lsGet(): Trip[] { try { const r = localStorage.getItem(LS_KEY); return r ? JSON.parse(r) : []; } catch { return []; } }
function lsSet(e: Trip[]) { try { localStorage.setItem(LS_KEY, JSON.stringify(e)); } catch {} }

export function TripLogProvider({ children }: { children: React.ReactNode }) {
  const [log, setLog] = useState<Trip[]>([]);
  const logRef = useRef<Trip[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // The latest list, so quick ticks on several trips build on each other
  const show = useCallback((next: Trip[]) => { logRef.current = next; setLog(next); }, []);

  // Whose log this is: undefined until we know, null when signed out
  const whose = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();
    async function init(uid: string | null) {
      setUserId(uid);
      if (uid) {
        const remote = await loadTripLog().catch(() => null);
        const local = lsGet();
        // The trip they ticked just before logging in
        const waiting = takeAfterSignIn("done");
        const add = waiting ? [...local, { slug: waiting }] : local;
        const fresh = add.filter(e => !remote?.some(r => r.slug === e.slug));
        show([...(remote ?? []), ...local.filter(e => !remote?.some(r => r.slug === e.slug))]);
        const next = remote && fresh.length > 0 ? await changeTripLog(fresh).catch(() => null) : remote;
        if (next) { show(next); localStorage.removeItem(LS_KEY); }
        if (waiting && next) {
          toast.success(LOGGED.title, LOGGED.options);
          if (fresh.some(e => e.slug === waiting)) announceEarned("trip_log");
        } else if (waiting) toast.error("That one didn't make it into your log. Tap Done again.");
      } else {
        show(lsGet());
      }
      setLoading(false);
    }
    // Fires once with the stored session, then on every sign-in or out. The session is read locally,
    // so a weak connection doesn't make a member look signed out; the server checks it on every save.
    // Run after the callback returns: Supabase holds its lock until then.
    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      // It fires again whenever the tab is looked at. Loading again then could put back an older
      // list over a trip that's just been ticked.
      const uid = session?.user?.id ?? null;
      if (uid === whose.current) return;
      whose.current = uid;
      setLoading(true);
      setTimeout(() => init(uid), 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [show]);

  const markDone = useCallback(async (slug: string, date?: string) => {
    const current = logRef.current, old = current.find(e => e.slug === slug);
    if (old && !date) return true;
    const entry: Trip = { ...old, slug, date: date ?? todayHere() };
    show(old ? current.map(e => e.slug === slug ? entry : e) : [...current, entry]);
    if (!userId) { lsSet(logRef.current); return true; }
    // Saved before the XP call, which checks badges against the saved log
    if (!(await changeTripLog([{ slug, date }]).catch(() => null))) {
      // Only this trip goes back to how it was: others may have been ticked meanwhile
      show(old ? logRef.current.map(e => e.slug === slug ? old : e) : logRef.current.filter(e => e.slug !== slug));
      return false;
    }
    if (old) xpChanged(); else announceEarned("trip_log");
    return true;
  }, [userId, show]);

  const unmark = useCallback(async (slug: string) => {
    const old = logRef.current.find(e => e.slug === slug);
    show(logRef.current.filter(e => e.slug !== slug));
    if (!userId) { lsSet(logRef.current); return true; }
    if (!(await changeTripLog([], [slug]).catch(() => null))) { if (old) show([...logRef.current, old]); return false; }
    xpChanged();
    return true;
  }, [userId, show]);

  return (
    <TripLogContext.Provider value={{ log, isDone: s => log.some(e => e.slug === s), markDone, unmark, loading }}>
      {children}
    </TripLogContext.Provider>
  );
}
