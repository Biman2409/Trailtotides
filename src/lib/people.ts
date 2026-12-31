// Member profiles and Trail Mates: the rules, shared by the server and the browser.
// Tables: supabase/migrations/20261230010000_create_trail_mates.sql

export type Visibility = "private" | "mates" | "public";
export const MAX_NOTE = 200;
/** Trail Mates and chat are for adults: they confirm it once. Kept in the account's
 *  app_metadata, which only the server can write. */
export const isAdult = (u: { app_metadata?: Record<string, unknown> } | null | undefined) => typeof u?.app_metadata?.adult_confirmed_at === "string";
export const ADULTS_ONLY = "Tick the box to confirm you're 18 or over.";
export const MAX_REPORT = 500;

export const VISIBILITY: { key: Visibility; title: string; body: string }[] = [
  { key: "public", title: "Members", body: "Anyone logged in to Trail to Tides can open your profile from your name." },
  { key: "mates", title: "Trail Mates only", body: "Trail Mates see your profile. Other members see your name and picture, and can ask to be a mate." },
  { key: "private", title: "Private", body: "Only you. Your name still shows on what you post, but nobody can click it." },
];

/** The parts of a profile its owner can hide from everyone else, in the order they appear */
export const SECTIONS = [
  { key: "together", title: "Done together", body: "Trips you and a Trail Mate both confirmed." },
  { key: "passport", title: "Adventure Passport", body: "Your stamps, badges, level and adventures done." },
  { key: "ace", title: "Capability scores", body: "Your eight ACE scores and rank." },
  { key: "photos", title: "Photos", body: "They still show on adventure pages." },
  { key: "reviews", title: "Reviews", body: "They still show on adventure pages." },
  { key: "stories", title: "Stories", body: "They still show on the Stories page." },
  { key: "wishlist", title: "Wishlist", body: "Handy for spotting treks you both want to do." },
] as const;
export type Section = (typeof SECTIONS)[number]["key"];
export const isSection = (s: unknown): s is Section => SECTIONS.some((x) => x.key === s);

export type ReportKind = "profile" | "request" | "photo" | "review" | "comment" | "message" | "company" | "group_message";
/** What's being reported, in words */
export const REPORT_WHAT: Record<ReportKind, string> = { profile: "this person", request: "this request", photo: "this photo", review: "this review", comment: "this comment", message: "this message", company: "this post", group_message: "this message" };
export const REPORT_REASONS = [
  { key: "harassment", label: "Harassment or bullying" },
  { key: "safety", label: "Someone could get hurt" },
  { key: "inappropriate", label: "Offensive or sexual content" },
  { key: "fake", label: "Pretending to be someone else" },
  { key: "spam", label: "Spam or a scam" },
  { key: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["key"];

export const blockWarning = (first: string) => `Block ${first}? You won't be able to open each other's profiles, you'll stop being mates, and you won't share groups any more: ${first} leaves the ones you run, and you leave the rest.`;

/** Where two people stand, from one side. "sent" and "received" are requests still waiting. */
export type Relation = "self" | "none" | "sent" | "received" | "mates";
export interface MateRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "declined";
  withdrawn: boolean;
  note: string;
  created_at: string;
  responded_at: string | null;
}

/** The sender of a declined request keeps seeing "sent": being turned down is never announced. */
export function relationOf(row: Pick<MateRow, "requester_id" | "status" | "withdrawn"> | null | undefined, viewer: string): Relation {
  if (!row) return "none";
  if (row.status === "accepted") return "mates";
  if (row.requester_id === viewer) return row.withdrawn ? "none" : "sent";
  return row.status === "pending" && !row.withdrawn ? "received" : "none";
}

/** "full": the whole profile. "card": name, picture and a way to ask. "hidden": as if it weren't there. */
export function accessFor(visibility: Visibility, relation: Relation): "full" | "card" | "hidden" {
  if (relation === "self" || visibility === "public") return "full";
  if (visibility === "private") return "hidden";
  return relation === "mates" ? "full" : "card";
}

/** How long a declined request stays declined before the same person can ask afresh */
const ASK_AGAIN_DAYS = 30;

/** What asking someone does, given what's already between you */
export function askOutcome(row: MateRow | null, me: string, now = Date.now()): "new" | "already" | "accept" | "restart" | "quiet" {
  if (!row) return "new";
  if (row.status === "accepted") return "already";
  if (row.requester_id !== me) return row.status === "pending" ? "accept" : "restart";
  if (row.status === "pending") return "already";
  const since = now - new Date(row.responded_at ?? row.created_at).getTime();
  return since > ASK_AGAIN_DAYS * 86400_000 ? "restart" : "quiet";
}

export const personHref = (username: string) => `/people/${encodeURIComponent(username)}`;
