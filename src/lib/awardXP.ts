import { toast } from "sonner";
import { XP, type Gain, type XPAction } from "@/lib/xp";
import { hasSession } from "@/lib/signedIn";

// Before badges were tracked on the account, each browser kept its own list of the ones
// it had announced. It's sent once to seed the account's list, then dropped.
const LEGACY_EARNED_KEY = "earned_achievement_ids";

function takeLegacyEarned(): string[] | undefined {
  try {
    const raw = localStorage.getItem(LEGACY_EARNED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : undefined;
  } catch { return undefined; }
}

/** Something that earned XP was taken away: whatever shows the total should look again */
export function xpChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("xp:updated"));
}

const gainLine = (gains: Gain[]) => gains.map((g) => (g.n > 1 ? `${XP[g.action].label} × ${g.n}` : XP[g.action].label)).join(", ");

/**
 * Asks the server what's new since this account was last told, and says so: XP, a level, badges.
 * `action` is what they just did. Without it, this catches up on what happened while they were
 * away, like a request someone accepted. The server counts the XP itself.
 */
export function announceEarned(action?: XPAction): Promise<void> {
  // One at a time: a review also logs the trip, and asking twice at once would announce both twice
  return (last = last.then(() => tell(action)));
}
let last: Promise<void> = Promise.resolve();

async function tell(action?: XPAction): Promise<void> {
  // XP lives on an account: signed out, there's nothing to tell
  if (!(await hasSession())) return;
  try {
    const known = takeLegacyEarned();
    const res = await fetch("/api/achievements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ known, action }) });
    if (!res.ok) return;
    if (known) { try { localStorage.removeItem(LEGACY_EARNED_KEY); } catch {} }
    const { newIds, gains, level } = (await res.json()) as { newIds: string[]; gains: Gain[]; level: string | null };
    if (gains.length) {
      toast.success(`+${gains.reduce((sum, g) => sum + g.xp, 0)} XP · ${gainLine(gains)}`, { duration: 4500 });
      xpChanged();
    }
    const view = (to: string) => ({ label: "View", onClick: () => { window.location.href = to; } });
    if (level) toast(`You're a ${level} now`, { description: "New level reached. The view's better from here.", duration: 6000, action: view("/profile#level") });
    if (!newIds.length) return;
    // Loaded only when there is a badge to announce: the badge list pulls in all the adventure
    // data, and this module is part of every page (the trip log and wishlist use it)
    const { ALL_BADGES } = await import("@/lib/achievements");
    const badges = ALL_BADGES.filter((x) => newIds.includes(x.id));
    if (badges.length > 2) toast(`${badges.length} badges unlocked`, { description: badges.map((b) => b.name).join(", "), duration: 6000, action: view("/profile#trophies") });
    else for (const b of badges) toast(`Badge unlocked: ${b.name}`, { description: b.description, duration: 6000, action: view("/profile#trophies") });
  } catch {
    // Silent: XP is non-critical
  }
}
