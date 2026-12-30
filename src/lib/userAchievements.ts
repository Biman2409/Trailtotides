import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { ACE } from "@/lib/ace";
import { getAchievements, isListed, type Achievement, type EngagementStats } from "@/lib/achievements";
import { tripsOf, wishesOf } from "@/lib/userLists";
import { gainsSince, getTier, xpFor, XP_ACTIONS, type Gain, type XPCounts } from "@/lib/xp";

// The one place that works out someone's XP and badges. The profile, the Trophy Cabinet, the
// unlock pop-ups, the Adventure Passport and the admin panel all read it, so they can't disagree.
// Everything is counted from the real records: what's on the account now, plus the things that
// took two people, which the database writes down as they happen (xp_awards). A browser can't ask
// for XP; the one thing taken on its word is having compared adventures, which happens there only.

const ACE_AXES: (keyof ACE)[] = ["stamina", "power", "strength", "agility", "water", "altitude", "focus", "nerve"];
const BUCKET = "user-data";
const PHOTOS_PER_ADVENTURE = 3;

/** From before XP was counted from the records. Still read for first steps and logging times. */
interface LoggedEvent { action: string; adventure_slug?: string; created_at?: string; revoked?: boolean }

/** What the database's member_activity() returns */
export interface Activity {
  reviews: string[]; photos: Record<string, number>;
  stories: number; asks: number; comments: number; cheers: number;
  awards: Partial<Record<"mate" | "together" | "group_trip" | "challenge" | "invite", number>>;
}

export interface UserBadges {
  /** The account's ACE result, or null before the assessment */
  ace: ACE | null;
  totalXP: number;
  counts: XPCounts;
  engagement: EngagementStats;
  earned: Achievement[];
  /** Earned XP before announcements were kept on the account, and was told about it then */
  toldBefore: boolean;
}

async function xpLog(admin: SupabaseClient, id: string): Promise<LoggedEvent[]> {
  // Asked for under a new name each time: Storage serves a saved copy otherwise, up to an hour old
  const { data, error } = await admin.storage.from(BUCKET).download(`xp/${id}.json`, { cacheNonce: crypto.randomUUID() });
  if (error && !/object not found/i.test(error.message)) throw new Error(`xp log: ${error.message}`);
  const log: unknown = data ? JSON.parse(await data.text()) : [];
  return Array.isArray(log) ? log : [];
}

/** The ACE result saved on the account by /api/ace-profile, or null if they haven't taken it */
function accountAce(user: Pick<User, "user_metadata">): ACE | null {
  const raw = user.user_metadata?.ace_profile as Partial<Record<keyof ACE, number>> | undefined;
  if (!raw || !ACE_AXES.some((ax) => (raw[ax] ?? 0) > 0)) return null;
  return Object.fromEntries(ACE_AXES.map((ax) => [ax, raw[ax] ?? 0])) as unknown as ACE;
}

export async function loadUserBadges(admin: SupabaseClient, user: Pick<User, "id" | "user_metadata">): Promise<UserBadges> {
  const [log, tripLog, wishlist, { data, error }] = await Promise.all([
    xpLog(admin, user.id),
    tripsOf(admin, user.id),
    wishesOf(admin, user.id),
    admin.rpc("member_activity", { p_user: user.id }),
  ]);
  // Half the picture would show someone a lower level than they have
  if (error) throw new Error(`member activity: ${error.message}`);
  const did = data as Activity;
  const logged = log.filter((e) => !e.revoked);
  const before = (action: string) => logged.some((e) => e.action === action);

  // Only adventures the site has: the passport can't stamp any others, and the two must agree
  const trips = tripLog.filter((t) => isListed(t.slug));
  const photos = Object.values(did.photos).reduce((sum, n) => sum + Math.min(n, PHOTOS_PER_ADVENTURE), 0);
  const full = trips.filter((t) => did.reviews.includes(t.slug) && did.photos[t.slug]).length;
  const ace = accountAce(user);

  const counts: XPCounts = {
    // First steps are for having taken them, so emptying a wishlist doesn't take one back
    ace_complete: ace || before("ace_complete") ? 1 : 0,
    wishlist: wishlist.length || before("wishlist") ? 1 : 0,
    compare: before("compare") ? 1 : 0,
    trip_log: trips.length, review: did.reviews.length, photo: photos, full_story: full,
    story: did.stories, ask_me: did.asks, comment: did.comments, cheer: did.cheers,
    ...did.awards,
  };
  const totalXP = xpFor(counts);
  const engagement: EngagementStats = {
    completed: trips.length, wishlisted: wishlist.length, reviews: did.reviews.length, photos, stories: did.stories, full,
    mates: did.awards.mate ?? 0, together: did.awards.together ?? 0, groupTrips: did.awards.group_trip ?? 0,
    challenges: did.awards.challenge ?? 0, invites: did.awards.invite ?? 0, cheers: did.cheers, comments: did.comments, asks: did.asks,
    trips, wishlist,
    loggedAt: [...trips.flatMap((t) => (t.at ? [t.at] : [])), ...logged.flatMap((e) => (e.action === "trip_log" && e.created_at ? [e.created_at] : []))],
  };
  return { ace, totalXP, counts, engagement, earned: getAchievements(totalXP, engagement), toldBefore: log.some((e) => e.action !== "compare") };
}

/** Remembers that they've compared adventures, which only their browser sees */
export async function noteCompare(admin: SupabaseClient, userId: string): Promise<void> {
  const log = await xpLog(admin, userId);
  if (log.some((e) => e.action === "compare" && !e.revoked)) return;
  const blob = new Blob([JSON.stringify([...log, { action: "compare", adventure_slug: "", created_at: new Date().toISOString() }])], { type: "application/json" });
  const { error } = await admin.storage.from(BUCKET).upload(`xp/${userId}.json`, blob, { upsert: true, contentType: "application/json" });
  if (error) throw error;
}

export interface News { newIds: string[]; gains: Gain[]; /** The level they've just reached */ level: string | null }

/**
 * What this account has earned since it was last told: badges, XP and perhaps a level. Marks it told
 * in the same step (claim_earned in the database), so each thing is announced once, whatever else
 * is open. If that step fails, nothing is announced: hearing it later beats hearing it on every page.
 *
 * An account from before this was kept (`toldBefore`) starts with everything it has counted as told,
 * so nobody hears it all again. `known` (the badges this browser announced back then) and `action`
 * (what they did a moment ago) are the exceptions.
 */
export async function claimNews(admin: SupabaseClient, userId: string, now: UserBadges, known?: string[], action?: string): Promise<News> {
  const earnedIds = now.earned.map((b) => b.id);
  const { data, error } = await admin.rpc("claim_earned", { p_user: userId, p_badges: earnedIds, p_xp: now.counts });
  if (error) throw new Error(`claiming what's new: ${error.message}`);
  const { badges: stored, xp: seen } = data as { badges: string[] | null; xp: XPCounts | null };

  const told = new Set(stored ?? known ?? (now.toldBefore ? earnedIds : []));
  const newIds = earnedIds.filter((id) => !told.has(id));

  const just = XP_ACTIONS.find((a) => a === action);
  const was: XPCounts = seen ?? (!now.toldBefore ? {} : { ...now.counts, ...(just && now.counts[just] ? { [just]: now.counts[just]! - 1 } : {}) });
  const gains = gainsSince(was, now.counts);
  const level = getTier(now.totalXP), risen = gains.length > 0 && level.level > getTier(xpFor(was)).level;
  return { newIds, gains, level: risen ? level.name : null };
}
