// What someone tapped just before being sent to log in ("save this", "I've done this"), so it can
// be finished for them once they're in. Kept an hour: long enough to sign up and open the email.

export type AfterSignIn = { kind: "wishlist" | "done"; slug: string };

const KEY = "ttt_after_sign_in";
const KEEP_MS = 60 * 60_000;

export function rememberForSignIn(task: AfterSignIn) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...task, at: Date.now() })); } catch { /* storage off: they tap again */ }
}

/** The adventure waiting for this kind of task, if any. Taken once: asking again returns null. */
export function takeAfterSignIn(kind: AfterSignIn["kind"]): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "null") as (AfterSignIn & { at: number }) | null;
    if (!t || t.kind !== kind) return null;
    localStorage.removeItem(KEY);
    return typeof t.slug === "string" && Date.now() - t.at < KEEP_MS ? t.slug : null;
  } catch { return null; }
}
