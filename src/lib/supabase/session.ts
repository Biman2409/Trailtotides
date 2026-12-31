import type { Session } from "@supabase/supabase-js";

/** Whether this browser may hold a session: its cookie is there, or the address has just brought one
 *  (some emailed links do). Signing in always ends in a full page load, so a check on load is enough. */
export function maySignIn(cookie: string, address: string): boolean {
  return /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=[^;]/.test(cookie) || /[?#&](?:code|access_token)=/.test(address);
}
const mayHaveSession = () => maySignIn(document.cookie, location.search + location.hash);

/**
 * Tells you who is signed in: once at the start, then on every sign-in or out. Supabase's code is
 * large, so it's only fetched for browsers that may hold a session; a signed-out visitor never
 * downloads it. Returns a function that stops listening.
 */
export function onSession(tell: (session: Session | null) => void): () => void {
  let stop = () => {}, over = false, started = false;

  const start = async () => {
    if (started || over || !mayHaveSession()) return;
    started = true;
    try {
      const { createClient } = await import("./client");
      if (over) return;
      const { data } = createClient().auth.onAuthStateChange((_, session) => tell(session));
      stop = () => data.subscription.unsubscribe();
    } catch {
      started = false; // no signal: try again when they come back to the page
    }
  };

  // Signed in from another tab meanwhile
  const back = () => { if (!document.hidden) start(); };
  document.addEventListener("visibilitychange", back);
  if (mayHaveSession()) start();
  else queueMicrotask(() => { if (!over && !started) tell(null); });

  return () => { over = true; document.removeEventListener("visibilitychange", back); stop(); };
}

/** The stored session, read locally (no network); null when signed out */
export async function getSession(): Promise<Session | null> {
  if (!mayHaveSession()) return null;
  const { createClient } = await import("./client");
  return (await createClient().auth.getSession()).data.session;
}
