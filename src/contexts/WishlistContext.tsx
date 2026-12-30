"use client";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { loadWishlist, changeWishlist } from "@/app/wishlist/actions";
import { takeAfterSignIn } from "@/lib/afterSignIn";
import { changedSlugs } from "@/lib/userLists";
import { announceEarned } from "@/lib/awardXP";

// The wishlist needs an account: signed out, nothing is saved and toggle does nothing,
// so callers check signedIn and ask the visitor to log in.
interface WishlistCtx {
  saved: Set<string>;
  isSaved: (slug: string) => boolean;
  /** false when the change couldn't be saved (and was undone) */
  toggle: (slug: string) => Promise<boolean>;
  clearAll: () => Promise<boolean>;
  loading: boolean;
  signedIn: boolean;
}

const WishlistContext = createContext<WishlistCtx>({
  saved: new Set(),
  isSaved: () => false,
  toggle: async () => false,
  clearAll: async () => false,
  loading: true,
  signedIn: false,
});

export function useWishlist() {
  return useContext(WishlistContext);
}

const LS_KEY = "ttt_saved_adventures";

function lsGet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch { return new Set(); }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSavedState] = useState<Set<string>>(new Set());
  // The latest list, so quick taps on several hearts build on each other
  const savedRef = useRef(saved);
  const setSaved = useCallback((next: Set<string>) => { savedRef.current = next; setSavedState(next); }, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Whose list this is: undefined until we know, null when signed out
  const whose = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();

    async function init(uid: string | null) {
      setUserId(uid);
      if (uid) {
        // Load from server storage via server action
        const remote = await loadWishlist().catch(() => null);
        // Merge any guest saves left from when signed-out saving was allowed
        const local = [...lsGet()];
        // What they tapped just before logging in
        const waiting = takeAfterSignIn("wishlist");
        const add = waiting ? [...local, waiting] : local;
        setSaved(new Set([...(remote ?? []), ...local]));
        if (add.length > 0) {
          const next = await changeWishlist(add).catch(() => null);
          if (next) {
            setSaved(new Set(next));
            localStorage.removeItem(LS_KEY);
          }
          if (waiting && next) { toast.success("Saved to your wishlist"); announceEarned("wishlist"); }
          else if (waiting) toast.error("That one slipped off your wishlist. Tap the heart again.");
        }
      } else {
        setSaved(new Set());
      }
      setLoading(false);
    }

    // Fires once with the stored session, then on every sign-in or out. The session is read locally,
    // so a weak connection doesn't make a member look signed out; the server checks it on every save.
    // Run after the callback returns: Supabase holds its lock until then.
    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      // It fires again whenever the tab is looked at: loading again then could put back an older list
      const uid = session?.user?.id ?? null;
      if (uid === whose.current) return;
      whose.current = uid;
      setLoading(true);
      setTimeout(() => init(uid), 0);
    });

    return () => listener.subscription.unsubscribe();
  }, [setSaved]);

  const toggle = useCallback(async (slug: string) => {
    if (!userId) return false;
    const removing = savedRef.current.has(slug);
    const [add, remove] = removing ? [[], [slug]] : [[slug], []];
    setSaved(new Set(changedSlugs([...savedRef.current], add, remove)));
    if (await changeWishlist(add, remove).catch(() => null)) return true;
    setSaved(new Set(changedSlugs([...savedRef.current], remove, add)));
    return false;
  }, [userId, setSaved]);

  const clearAll = useCallback(async () => {
    if (!userId) return false;
    const before = [...savedRef.current];
    setSaved(new Set());
    if (await changeWishlist([], before).catch(() => null)) {
      if (before.length) toast("Wishlist cleared. A blank map.", {
        duration: 8000,
        action: {
          label: "Undo",
          onClick: async () => {
            const back = await changeWishlist(before).catch(() => null);
            if (back) { setSaved(new Set(back)); toast.success("All back where they were."); }
            else toast.error("We couldn't bring your wishlist back. Please save those adventures again.");
          },
        },
      });
      return true;
    }
    setSaved(new Set(before));
    toast.error("We couldn't clear your wishlist, so it's all still there. Please try again.");
    return false;
  }, [userId, setSaved]);

  return (
    <WishlistContext.Provider value={{ saved, isSaved: (s) => saved.has(s), toggle, clearAll, loading, signedIn: !!userId }}>
      {children}
    </WishlistContext.Provider>
  );
}
