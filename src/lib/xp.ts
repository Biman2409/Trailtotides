// XP: what earns it, how much, and the levels it adds up to.
//
// How it's set:
//  - The more it takes, or the more it helps someone else, the more it's worth.
//  - Everything is capped, so no single habit climbs the ladder. Ticking off trips alone stops
//    short of Expeditioner; so does being sociable without going anywhere.
//  - What can be checked is counted from the real thing on the server (lib/userAchievements.ts).
//    What takes two people needs the other person's yes.
//  - Nothing is paid for messages, likes given, comparing, logging in, or opening a profile: all but the last
//    would only buy noise, and nobody should trade privacy for points.
//  - The top level, 9,000, is about ten trips logged, reviewed and photographed, two stories and
//    some company. There's about 16,000 XP to be had, so there are many ways up, and it can be
//    reached without Trail Mates.
//  - Totals are worked out afresh each time, so a change here re-scores everyone. A new scale must
//    never leave anyone with less than the last one did (tests/ace.test.ts checks).

export type XPGroup = "first" | "trail" | "mates" | "community";

export interface XPSource {
  xp: number;
  /** How many times it earns */
  cap: number;
  group: XPGroup;
  /** What was earned, for the pop-up */
  label: string;
  /** What to do, for the list of ways to earn */
  how: string;
  href: string;
}

const source = (group: XPGroup, xp: number, cap: number, label: string, how: string, href: string): XPSource => ({ group, xp, cap, label, how, href });

export const XP = {
  ace_complete: source("first",     300, 1,  "Adventure Matchmaker",  "Take the Adventure Matchmaker",               "/matchmaker"),
  wishlist:     source("first",     100, 1,  "First wishlist save",   "Save your first adventure",                   "/explore"),
  trip_log:     source("trail",     200, 15, "Adventure completed",   "Mark an adventure as done",                   "/explore"),
  review:       source("trail",     150, 15, "Review",                "Review an adventure",                         "/explore"),
  photo:        source("trail",     75,  45, "Photo",                 "Add a photo, up to 3 per adventure",          "/explore"),
  full_story:   source("trail",     100, 15, "The full story",        "Log, review and photograph the same trip",    "/explore"),
  story:        source("community", 400, 5,  "Story published",       "Get a story published",                       "/stories/submit"),
  mate:         source("mates",     100, 10, "New Trail Mate",        "Make a Trail Mate",                           "/trail-mates#find"),
  invite:       source("mates",     150, 5,  "Friend joined",         "Bring a new member with your invite link",    "/trail-mates#invite"),
  together:     source("mates",     150, 10, "Adventure together",    "Confirm an adventure you did with a mate",    "/trail-mates"),
  group_trip:   source("mates",     100, 5,  "Group trip planned",    "Settle on a trip and a date with a group",    "/trail-mates/groups"),
  challenge:    source("mates",     50,  4,  "Challenge on",          "Take on a challenge with a mate",             "/trail-mates/groups#challenges"),
  ask_me:       source("community", 50,  4,  "Happy to help",         "Offer to answer questions on a trip you've done", "/profile"),
  comment:      source("community", 10,  30, "Comment",               "Comment on someone's photo, review or trip",  "/explore"),
  cheer:        source("community", 20,  30, "Likes and kudos",       "Get likes on your photos, reviews and stories", "/explore"),
} satisfies Record<string, XPSource>;

export type XPAction = keyof typeof XP;
export type XPCounts = Partial<Record<XPAction, number>>;
export const XP_ACTIONS = Object.keys(XP) as XPAction[];

export const XP_GROUPS: { key: XPGroup; label: string }[] = [
  { key: "first", label: "first steps" },
  { key: "trail", label: "on the trail" },
  { key: "mates", label: "with trail mates" },
  { key: "community", label: "for the community" },
];

/** How many of an action earned XP */
export const counted = (counts: XPCounts, a: XPAction) => Math.min(counts[a] ?? 0, XP[a].cap);

/** Total XP for what someone has done. Worked out afresh each time, so changing a reward
 *  re-scores everyone the same way. */
export const xpFor = (counts: XPCounts) => XP_ACTIONS.reduce((sum, a) => sum + counted(counts, a) * XP[a].xp, 0);

/** Everything there is to earn */
export const ALL_XP = XP_ACTIONS.reduce((sum, a) => sum + XP[a].cap * XP[a].xp, 0);

export interface Gain { action: XPAction; n: number; xp: number }
/** What's new since `before` */
export function gainsSince(before: XPCounts, now: XPCounts): Gain[] {
  return XP_ACTIONS.map((action) => { const n = counted(now, action) - counted(before, action); return { action, n, xp: n * XP[action].xp }; }).filter((g) => g.n > 0);
}

/** A few good things to do next: first steps, then whatever they've done least of for its worth.
 *  Getting likes joins in once there's something of theirs to like. */
export function nextWays(counts: XPCounts, howMany = 3): XPAction[] {
  const open = XP_ACTIONS.filter((a) => a !== "full_story" && !(a === "cheer" && !counts.photo && !counts.review && !counts.story) && counted(counts, a) < XP[a].cap && !(["review", "photo", "ask_me", "together"].includes(a) && !counts.trip_log));
  // Likes are small but come in bunches, so ten are weighed as one thing to do
  const score = (a: XPAction) => (XP[a].group === "first" ? 1000 : 0) + (a === "cheer" ? (XP.cheer.xp * 10) / (1 + Math.floor((counts.cheer ?? 0) / 10)) : XP[a].xp / (1 + (counts[a] ?? 0)));
  return open.sort((a, b) => score(b) - score(a)).slice(0, howMany);
}

// ─── Levels ──────────────────────────────────────────────────────────────────

export interface XPTier {
  level: number;
  name: string;
  minXP: number;
  color: string;
  description: string;
}

/** The top level. More can be earned past it. */
export const TOP_XP = 9000;

// Eight levels, Drifter to Immortal. The first ones come quickly (the Matchmaker alone makes a
// Wanderer), and each step after is longer than the last. They reward taking part on Trail to Tides
// and say nothing about physical ability (that's the ACE rank).
export const XP_TIERS: XPTier[] = [
  { level: 1, name: "Drifter",      minXP: 0,      color: "#84cc16", description: "Curiosity is your compass." },
  { level: 2, name: "Wanderer",     minXP: 300,    color: "#22d3ee", description: "Finding your way." },
  { level: 3, name: "Rover",        minXP: 800,    color: "#3b82f6", description: "Reading terrain with ease." },
  { level: 4, name: "Rambler",      minXP: 1800,   color: "#8b5cf6", description: "The open road calls." },
  { level: 5, name: "Expeditioner", minXP: 3500,   color: "#f59e0b", description: "Leading the charge." },
  { level: 6, name: "Summiteer",    minXP: 5200,   color: "#f97316", description: "At the peak of the pursuit." },
  { level: 7, name: "Legend",       minXP: 7000,   color: "#ef4444", description: "Stories told around campfires." },
  { level: 8, name: "Immortal",     minXP: TOP_XP, color: "#ec4899", description: "They'll name a pass after you." },
];

export function getTier(xp: number): XPTier {
  for (let i = XP_TIERS.length - 1; i >= 0; i--) {
    if (xp >= XP_TIERS[i].minXP) return XP_TIERS[i];
  }
  return XP_TIERS[0];
}

export function getNextTier(xp: number): XPTier | null {
  const current = getTier(xp);
  return XP_TIERS.find(t => t.level === current.level + 1) ?? null;
}

/** Progress through the current level; full at the top */
export function getProgressPct(xp: number): number {
  const current = getTier(xp), next = getNextTier(xp);
  return next ? Math.round(((xp - current.minXP) / (next.minXP - current.minXP)) * 100) : 100;
}
