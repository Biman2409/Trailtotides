import type { ACE } from "./ace";
import { getACE, computeDifficulty } from "./ace";
import { adventures, type AdventureType } from "./data";
import { TOP_XP } from "./xp";
import { statesOf } from "./utils";

// Every badge, and the one set of rules that decides who has it. Badges reward what
// someone has done on the site (adventures logged, reviews, photos, stories, regions, Trail Mates), never the
// ACE™ self-assessment, which stays a capability check and nothing more.

export interface Achievement {
  id: string;
  name: string;
  description: string;
  /** Icon name — mapped in BadgeIcon (and BADGE_ICON_DEFS for the passport) */
  icon: string;
  /** "tier1" = pinnacle | "tier2" = domain masters | "tier3" = expedition badges */
  tier: "tier1" | "tier2" | "tier3";
  /** Shown as "???" until earned */
  secret?: boolean;
  rule: Rule;
}

type Stat = "completed" | "reviews" | "photos" | "stories" | "wishlisted" | "regions" | "full"
  | "mates" | "together" | "groupTrips" | "challenges" | "invites" | "cheers" | "comments" | "asks";
type Flag = "allTypes" | "extreme" | "monsoon" | "winter" | "nightOwl" | "groundhog" | "throwback" | "busyMonth";

type Rule =
  /** Log `need` adventures rated 4+ for one ACE skill */
  | { kind: "skill"; axis: keyof ACE; need: number }
  /** Earn `need` of these other badges */
  | { kind: "badges"; ids: string[]; need: number; hint: string }
  | { kind: "count"; stat: Stat; need: number }
  | { kind: "xp"; need: number }
  | { kind: "flag"; flag: Flag; hint: string };

/** An adventure counts toward a skill badge when it's rated at least this for that skill */
const SKILL_MIN = 4;
/** One of each of these for Jack of All Terrain — fixed, so new adventure types don't make it harder later */
const ALL_ROUNDER_TYPES: AdventureType[] = ["Trekking", "Motorcycling", "Cycling", "Mountaineering"];

const AXIS_NAME: Record<keyof ACE, string> = {
  stamina: "Stamina", power: "Power", strength: "Strength", agility: "Agility",
  water: "Water", altitude: "Altitude", focus: "Focus", nerve: "Nerve",
};

// ─── Single-skill badges (Tier 3) ────────────────────────────────────────────

// Five trips each, three for power, which few trips ask for. River Born waits for more water
// adventures and says so. Never raise a need: that would take the badge from people who have it.
const skill = (id: string, name: string, axis: keyof ACE, icon: string, description: string, need = 5): Achievement =>
  ({ id, name, icon, description, tier: "tier3", rule: { kind: "skill", axis, need } });

const SKILL_BADGES: Achievement[] = [
  skill("run-forrest-run",    "Long Hauler",  "stamina",  "Timer",        "Five long-haul adventures logged. Built for back-to-back days in the field."),
  skill("rhino-beetle",       "Load Bearer",        "power",    "Dumbbell",     "Three adventures that demand raw power. Carries impossible loads without breaking stride.", 3),
  skill("t-800",              "Iron Legs",           "strength", "BicepsFlexed", "Five adventures of sustained physical grind. Never quits."),
  skill("spidey-sense",       "Sure-Footed",        "agility",  "Footprints",   "Five adventures over rock, scree and ridge. Moves where others hesitate."),
  skill("little-mermaid",     "River Born",      "water",    "Waves",        "Five adventures on or in the water. Strong currents hold no fear."),
  skill("abominable-snowman", "Thin-Air Native",  "altitude", "MountainSnow", "Five high-altitude adventures. The thin air works for you."),
  skill("master-yoda",        "Steady Nerves",         "focus",    "ScanEye",      "Five adventures with real exposure. Calm and precise when it counts."),
  skill("john-rambo",         "Lone Ranger",          "nerve",    "Shield",       "Five remote, self-reliant adventures. No signal, no problem."),
];
const SKILL_IDS = SKILL_BADGES.map((b) => b.id);

// ─── Tier 1 — the pinnacle ───────────────────────────────────────────────────

const PINNACLE: Achievement[] = [
  {
    id: "one-above-all", name: "Complete Adventurer", icon: "Crown", tier: "tier1",
    description: "Every single-skill badge earned. The complete adventurer — nothing is out of reach.",
    rule: { kind: "badges", ids: SKILL_IDS, need: SKILL_IDS.length, hint: "Earn all 8 single-skill badges" },
  },
  {
    id: "over-9000", name: "Over 9000 Club", icon: "Gauge", tier: "tier1",
    description: "9,000 XP, and then some. The scale wasn't built for this.",
    rule: { kind: "xp", need: TOP_XP },
  },
  {
    id: "fellowship", name: "Soul of the Trail", icon: "Tent", tier: "tier1",
    description: "Four of the community's biggest badges. Half the people here have a better trip because of you.",
    rule: { kind: "badges", ids: ["rope-team", "partners-in-climb", "pied-piper", "crowd-favourite", "red-book", "gordon-ramsayd"], need: 4, hint: "Earn any 4 of Rope Team, Partners in Climb, Pied Piper, Crowd Favourite, Trail Chronicler and Trusted Critic" },
  },
  {
    id: "the-mad-titan", name: "All-Rounder", icon: "Award", tier: "tier1",
    description: "Four single-skill badges. A rare all-rounder with no weak terrain.",
    rule: { kind: "badges", ids: SKILL_IDS, need: 4, hint: "Earn any 4 single-skill badges" },
  },
];

// ─── Tier 2 — domain masters ─────────────────────────────────────────────────

const pair = (id: string, name: string, icon: string, a: string, b: string, description: string): Achievement => {
  const names = [a, b].map((x) => SKILL_BADGES.find((s) => s.id === x)!.name);
  return { id, name, icon, description, tier: "tier2", rule: { kind: "badges", ids: [a, b], need: 2, hint: `Earn ${names[0]} and ${names[1]}` } };
};

const DOMAIN: Achievement[] = [
  pair("incredible-hulk", "Unstoppable", "Zap",     "run-forrest-run", "rhino-beetle",       "Endurance and power, both proven. An unstoppable force."),
  pair("iron-sherpa",     "Terrain Master",     "Pickaxe", "t-800",           "spidey-sense",       "Strength and agility, both proven. Total command over any terrain."),
  pair("avatar-state",    "Sky and Current",    "Wind",    "little-mermaid",  "abominable-snowman", "Water and altitude, both proven. Rides above the clouds and commands the current."),
  pair("awakened-buddha", "Unshakeable Mind", "Brain",   "master-yoda",     "john-rambo",         "Focus and nerve, both proven. An unbreakable mind forged in the wild."),
  { id: "indiana-jones",     name: "Field Legend",      icon: "Globe",        tier: "tier2", description: "25 adventures logged. A legend of the field.", rule: { kind: "count", stat: "completed", need: 25 } },
  { id: "lara-croft",        name: "Seasoned Explorer", icon: "Medal",        tier: "tier2", description: "10 adventures logged. A seasoned explorer with stories to match.",      rule: { kind: "count", stat: "completed", need: 10 } },
  { id: "marco-polo",        name: "Marco Polo",        icon: "Route",        tier: "tier2", description: "Adventures in 6 regions. The map keeps getting bigger.",                rule: { kind: "count", stat: "regions", need: 6 } },
  { id: "gordon-ramsayd",    name: "Trusted Critic",    icon: "ChefHat",      tier: "tier2", description: "10 reviews written. The community reads your every word.",             rule: { kind: "count", stat: "reviews", need: 10 } },
  { id: "nolan-vision",      name: "Lens Master",       icon: "Clapperboard", tier: "tier2", description: "20 adventure photos uploaded. Your feed is the envy of the community.", rule: { kind: "count", stat: "photos", need: 20 } },
  { id: "red-book",          name: "Trail Chronicler",  icon: "ScrollText",   tier: "tier2", description: "3 stories published. Other people plan trips because of what you wrote.", rule: { kind: "count", stat: "stories", need: 3 } },
  { id: "nothing-left-out", name: "Nothing Left Out", icon: "ListChecks", tier: "tier2", description: "5 adventures logged, reviewed and photographed. You leave the trail better documented than you found it.", rule: { kind: "count", stat: "full", need: 5 } },
  { id: "rope-team", name: "Rope Team", icon: "Users", tier: "tier2", description: "10 Trail Mates. Nobody falls far with this lot around.", rule: { kind: "count", stat: "mates", need: 10 } },
  { id: "partners-in-climb", name: "Partners in Climb", icon: "Stamp", tier: "tier2", description: "5 adventures you and a mate both swear happened.", rule: { kind: "count", stat: "together", need: 5 } },
  { id: "pied-piper", name: "Pied Piper", icon: "Megaphone", tier: "tier2", description: "5 friends joined through your link. They followed you here, and they'd follow you up a hill.", rule: { kind: "count", stat: "invites", need: 5 } },
  { id: "crowd-favourite", name: "Crowd Favourite", icon: "ThumbsUp", tier: "tier2", description: "25 likes and kudos from other members. The Campfire likes you.", rule: { kind: "count", stat: "cheers", need: 25 } },
  { id: "trail-famous", name: "Trail Famous", icon: "Sparkles", tier: "tier2", description: "100 likes and kudos from other members. People you've never met know your summit face.", rule: { kind: "count", stat: "cheers", need: 100 } },
];

// ─── Tier 3 — expedition badges: skills, first steps, collections, secrets ──

const EXPEDITION: Achievement[] = [
  ...SKILL_BADGES,
  { id: "first-blood",     name: "First Footsteps",   icon: "CheckCircle2", tier: "tier3", description: "Your very first adventure logged. Every legend starts somewhere.",   rule: { kind: "count", stat: "completed", need: 1 } },
  { id: "bilbo-baggins",   name: "Trail Regular",     icon: "Backpack",     tier: "tier3", description: "5 adventures logged. You went on an adventure, and kept going.",     rule: { kind: "count", stat: "completed", need: 5 } },
  { id: "dora-explorer",   name: "Region Hopper"    , icon: "Map",          tier: "tier3", description: "Adventures in 3 regions. The map is opening up.",                                   rule: { kind: "count", stat: "regions", need: 3 } },
  { id: "swiss-army-knife", name: "Jack of All Terrain", icon: "Wrench",       tier: "tier3", description: "A trek, a ride, a cycle and a climb. A tool for every terrain.",           rule: { kind: "flag", flag: "allTypes", hint: "Log one each of Trekking, Motorcycling, Cycling and Mountaineering" } },
  { id: "leap-of-faith",   name: "Leap of Faith",     icon: "Flame",        tier: "tier3", description: "Your first Extreme adventure. No turning back now.",                  rule: { kind: "flag", flag: "extreme", hint: "Log an Extreme adventure" } },
  { id: "window-shopper",  name: "Window Shopper",    icon: "Compass",      tier: "tier3", description: "First adventure wishlisted. The dreaming has begun.",                 rule: { kind: "count", stat: "wishlisted", need: 1 } },
  { id: "dream-collector", name: "Dream Collector",   icon: "Heart",        tier: "tier3", description: "10 adventures wishlisted. The bucket list is getting serious.",       rule: { kind: "count", stat: "wishlisted", need: 10 } },
  { id: "rotten-tomato",   name: "First Verdict",     icon: "Star",         tier: "tier3", description: "Your first review. Your voice shapes the adventure community.",      rule: { kind: "count", stat: "reviews", need: 1 } },
  { id: "gossip-girl",     name: "Trail Correspondent", icon: "PenLine",      tier: "tier3", description: "5 reviews written. Everyone reads what you post.",              rule: { kind: "count", stat: "reviews", need: 5 } },
  { id: "shutter-bug",     name: "Shutter Bug",       icon: "Camera",       tier: "tier3", description: "Your first adventure photo. Every adventure deserves proof.",         rule: { kind: "count", stat: "photos", need: 1 } },
  { id: "peter-parker",    name: "Trail Photographer", icon: "Aperture",     tier: "tier3", description: "5 adventure photos. Your camera comes on every trip.",              rule: { kind: "count", stat: "photos", need: 5 } },
  { id: "once-upon-a-time", name: "Campfire Storyteller", icon: "BookOpen",  tier: "tier3", description: "Your first story published. Pull up a log, everyone's listening.",  rule: { kind: "count", stat: "stories", need: 1 } },
  { id: "full-story", name: "The Full Story", icon: "Layers", tier: "tier3", description: "One adventure logged, reviewed and photographed. That's how it's done.", rule: { kind: "count", stat: "full", need: 1 } },
  { id: "first-mate", name: "First Mate", icon: "Handshake", tier: "tier3", description: "Your first Trail Mate. Every expedition needs one.", rule: { kind: "count", stat: "mates", need: 1 } },
  { id: "inner-circle", name: "Inner Circle", icon: "Link2", tier: "tier3", description: "5 Trail Mates. The tent's getting cosy.", rule: { kind: "count", stat: "mates", need: 5 } },
  { id: "shared-summit", name: "Shared Summit", icon: "Mountain", tier: "tier3", description: "An adventure confirmed with a mate. Now there's a witness.", rule: { kind: "count", stat: "together", need: 1 } },
  { id: "out-of-the-chat", name: "It Left the Group Chat", icon: "MessagesSquare", tier: "tier3", description: "A group trip with a place and a date. Most never get this far.", rule: { kind: "count", stat: "groupTrips", need: 1 } },
  { id: "game-on", name: "Game On", icon: "Target", tier: "tier3", description: "Your first challenge with a mate. No backing out now.", rule: { kind: "count", stat: "challenges", need: 1 } },
  { id: "plus-one", name: "Plus One", icon: "UserPlus", tier: "tier3", description: "A friend joined through your link. Good company, delivered.", rule: { kind: "count", stat: "invites", need: 1 } },
  { id: "first-fan", name: "First Fan", icon: "Smile", tier: "tier3", description: "Someone liked what you shared. It's a start. Stay humble.", rule: { kind: "count", stat: "cheers", need: 1 } },
  { id: "warm-reception", name: "Warm Reception", icon: "HeartHandshake", tier: "tier3", description: "10 likes and kudos from other members. They came for the view and stayed for you.", rule: { kind: "count", stat: "cheers", need: 10 } },
  { id: "good-company", name: "Good Company", icon: "MessageCircle", tier: "tier3", description: "Comments on 10 other people's posts. You make the place friendlier.", rule: { kind: "count", stat: "comments", need: 10 } },
  { id: "open-book", name: "Open Book", icon: "Signpost", tier: "tier3", description: "Happy to answer questions on 3 adventures. Someone's trip just got easier.", rule: { kind: "count", stat: "asks", need: 3 } },
  { id: "singin-in-the-rain", name: "Monsoon Walker", icon: "CloudRain", tier: "tier3", secret: true, description: "An adventure in the monsoon, July or August. Rain gear on, and out anyway.", rule: { kind: "flag", flag: "monsoon", hint: "Log an adventure done in July or August" } },
  { id: "frozen",          name: "Deep Winter",       icon: "Snowflake",    tier: "tier3", secret: true, description: "An adventure in the depths of winter. Snow on the trail, frost on the tent.", rule: { kind: "flag", flag: "winter", hint: "Log an adventure done in December, January or February" } },
  { id: "dark-knight",     name: "Night Owl",         icon: "Moon",         tier: "tier3", secret: true, description: "Logged an adventure between midnight and 4am. Logged at the hour most people sleep.", rule: { kind: "flag", flag: "nightOwl", hint: "Log an adventure between midnight and 4am" } },
  { id: "groundhog-day",   name: "Encore",            icon: "Repeat",       tier: "tier3", secret: true, description: "Wishlisted an adventure you've already done. Once wasn't enough.", rule: { kind: "flag", flag: "groundhog", hint: "Wishlist an adventure you've already done" } },
  { id: "back-to-the-future", name: "Throwback", icon: "History", tier: "tier3", secret: true, description: "Logged an adventure from five or more years ago. Old stories count too.", rule: { kind: "flag", flag: "throwback", hint: "Log an adventure you did 5 or more years ago" } },
  { id: "fast-and-furious", name: "Full Calendar",    icon: "FastForward",  tier: "tier3", secret: true, description: "Three adventures in a single month. A very full calendar.", rule: { kind: "flag", flag: "busyMonth", hint: "Log 3 adventures done in the same month" } },
];

/** Every badge, rarest tier first */
export const ALL_BADGES: Achievement[] = [...PINNACLE, ...DOMAIN, ...EXPEDITION];

/** What a badge looks like to someone — a secret one stays "???" until they earn it */
export function badgeFace(b: Achievement, earned: boolean): Achievement {
  return b.secret && !earned ? { ...b, name: "???", icon: "Secret", description: "A secret badge. Keep exploring and you'll stumble on it." } : b;
}

// ─── What someone has done ───────────────────────────────────────────────────

export interface EngagementStats {
  completed?: number;
  reviews?: number;
  wishlisted?: number;
  photos?: number;
  /** Stories of theirs that we've published */
  stories?: number;
  /** Adventures logged, reviewed and photographed */
  full?: number;
  /** Trail Mates made, trips confirmed with one, group trips settled on, challenges taken on, and
   *  friends who joined through their link: all kept, whatever happens later */
  mates?: number; together?: number; groupTrips?: number; challenges?: number; invites?: number;
  /** Likes and kudos from other members; other people's posts commented on; trips they answer questions about */
  cheers?: number; comments?: number; asks?: number;
  /** The adventures they've logged, with the date they did each */
  trips?: { slug: string; date: string }[];
  /** Slugs they wishlisted after doing them */
  wishedAgain?: string[];
  /** Badges they've been given before. The wishlist ones stay: it's a list to empty by going */
  given?: string[];
  /** When they logged each trip on the site (ISO times) */
  loggedAt?: string[];
}

const LISTED = new Set(adventures.map((a) => a.slug));
/** Is this an adventure on the site? */
export const isListed = (slug: string) => LISTED.has(slug);

interface Facts {
  totalXP: number;
  counts: Record<Stat, number>;
  skill: Record<keyof ACE, number>;
  flags: Record<Flag, boolean>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function countBy(keys: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

/** How many adventures on the site count toward each skill badge — a skill badge is only
 *  reachable once there are enough of them */
const SKILL_AVAILABLE = Object.fromEntries(
  (Object.keys(AXIS_NAME) as (keyof ACE)[]).map((ax) => [ax, adventures.filter((a) => getACE(a)[ax] >= SKILL_MIN).length]),
) as Record<keyof ACE, number>;

function factsOf(totalXP: number, e: EngagementStats): Facts {
  const seen = new Set<string>();
  const logged = (e.trips ?? []).flatMap((t) => {
    const adv = adventures.find((a) => a.slug === t.slug);
    if (!adv || seen.has(adv.slug)) return [];
    seen.add(adv.slug);
    return [{ adv, ace: getACE(adv), date: t.date ?? "", month: Number(t.date?.slice(5, 7)) }];
  });

  const given = new Set(e.given);
  const wishedBefore = given.has("dream-collector") ? 10 : given.has("window-shopper") ? 1 : 0;

  const skill = Object.fromEntries((Object.keys(AXIS_NAME) as (keyof ACE)[]).map((ax) => [ax, logged.filter((l) => l.ace[ax] >= SKILL_MIN).length])) as Record<keyof ACE, number>;
  const perState = new Map<string, number>();
  for (const l of logged) for (const s of statesOf(l.adv.state)) perState.set(s, (perState.get(s) ?? 0) + 1);
  const types = new Set(logged.map((l) => l.adv.type));

  return {
    totalXP,
    counts: {
      completed: e.completed ?? logged.length,
      reviews: e.reviews ?? 0,
      photos: e.photos ?? 0,
      stories: e.stories ?? 0,
      wishlisted: Math.max(e.wishlisted ?? 0, wishedBefore),
      regions: perState.size,
      full: e.full ?? 0,
      mates: e.mates ?? 0, together: e.together ?? 0, groupTrips: e.groupTrips ?? 0, challenges: e.challenges ?? 0, invites: e.invites ?? 0,
      cheers: e.cheers ?? 0, comments: e.comments ?? 0, asks: e.asks ?? 0,
    },
    skill,
    flags: {
      allTypes: ALL_ROUNDER_TYPES.every((t) => types.has(t)),
      extreme: logged.some((l) => computeDifficulty(l.ace) === "Extreme"),
      monsoon: logged.some((l) => l.month === 7 || l.month === 8),
      winter: logged.some((l) => l.month === 12 || l.month === 1 || l.month === 2),
      // Logged on the site between midnight and 4am India time
      nightOwl: (e.loggedAt ?? []).some((at) => { const h = new Date(Date.parse(at) + IST_OFFSET_MS).getUTCHours(); return h < 4; }),
      groundhog: given.has("groundhog-day") || (e.wishedAgain ?? []).some((slug) => seen.has(slug)),
      throwback: logged.some((l) => l.date && Date.now() - Date.parse(l.date) >= 5 * 365.25 * DAY_MS),
      busyMonth: [...countBy(logged.map((l) => l.date.slice(0, 7)).filter(Boolean)).values()].some((n) => n >= 3),
    },
  };
}

// ─── Progress, and from it who has what ──────────────────────────────────────

export interface BadgeProgress {
  /** How to unlock it, in a few words */
  hint: string;
  have: number;
  need: number;
}

const COUNT_HINT: Record<Stat, (n: number) => string> = {
  completed:  (n) => (n === 1 ? "Log your first adventure" : `Log ${n} adventures`),
  reviews:    (n) => (n === 1 ? "Write your first review" : `Write ${n} reviews`),
  photos:     (n) => (n === 1 ? "Upload your first adventure photo" : `Upload ${n} adventure photos`),
  stories:    (n) => (n === 1 ? "Get your first story published" : `Get ${n} stories published`),
  wishlisted: (n) => (n === 1 ? "Wishlist an adventure" : `Wishlist ${n} adventures`),
  regions:    (n) => `Log adventures in ${n} regions`,
  full:       (n) => (n === 1 ? "Log, review and photograph one adventure" : `Log, review and photograph ${n} adventures`),
  mates:      (n) => (n === 1 ? "Make your first Trail Mate" : `Make ${n} Trail Mates`),
  together:   (n) => (n === 1 ? "Confirm an adventure you did with a mate" : `Confirm ${n} adventures you did with mates`),
  groupTrips: () => "Settle on a trip and a date with a group",
  challenges: () => "Take on a challenge with a mate",
  invites:    (n) => (n === 1 ? "Bring a new member with your invite link" : `Bring ${n} new members with your invite link`),
  cheers:     (n) => (n === 1 ? "Get your first like on something you've shared" : `Get ${n} likes and kudos from other members`),
  comments:   (n) => `Comment on ${n} posts by other people`,
  asks:       (n) => `Offer to answer questions on ${n} adventures you've done`,
};

/** Can anyone earn this with the adventures on the site today? */
function reachable(b: Achievement): boolean {
  const r = b.rule;
  if (r.kind === "skill") return SKILL_AVAILABLE[r.axis] >= r.need;
  if (r.kind === "badges") return r.ids.filter((id) => reachable(ALL_BADGES.find((x) => x.id === id)!)).length >= r.need;
  return true;
}

function progressWith(b: Achievement, f: Facts, earned: Set<string>): BadgeProgress {
  const r = b.rule;
  switch (r.kind) {
    case "skill": {
      const soon = reachable(b) ? "" : " · more coming soon";
      return { hint: `Log ${r.need} adventures rated ${SKILL_MIN}+ for ${AXIS_NAME[r.axis]}${soon}`, have: Math.min(f.skill[r.axis], r.need), need: r.need };
    }
    case "badges":
      return { hint: r.hint, have: Math.min(r.ids.filter((id) => earned.has(id)).length, r.need), need: r.need };
    case "count":
      return { hint: COUNT_HINT[r.stat](r.need), have: Math.min(f.counts[r.stat], r.need), need: r.need };
    case "xp":
      return { hint: `Reach ${r.need.toLocaleString("en-IN")} XP`, have: Math.min(f.totalXP, r.need), need: r.need };
    case "flag":
      return { hint: r.hint, have: f.flags[r.flag] ? 1 : 0, need: 1 };
  }
}

/** Earned badge ids — badges built from other badges are worked out after those */
function earnedIds(f: Facts): Set<string> {
  const earned = new Set<string>();
  const none = new Set<string>();
  for (const b of ALL_BADGES) if (b.rule.kind !== "badges") {
    const p = progressWith(b, f, none);
    if (p.have >= p.need) earned.add(b.id);
  }
  for (const b of ALL_BADGES) if (b.rule.kind === "badges") {
    const p = progressWith(b, f, earned);
    if (p.have >= p.need) earned.add(b.id);
  }
  return earned;
}

/** Every badge someone has earned, rarest first */
export function getAchievements(totalXP = 0, engagement: EngagementStats = {}): Achievement[] {
  const earned = earnedIds(factsOf(totalXP, engagement));
  return ALL_BADGES.filter((b) => earned.has(b.id));
}

/** How far someone is toward any badge, earned or not — the same rules getAchievements uses */
export function badgeProgress(id: string, totalXP = 0, engagement: EngagementStats = {}): BadgeProgress | null {
  const b = ALL_BADGES.find((x) => x.id === id);
  if (!b) return null;
  const f = factsOf(totalXP, engagement);
  return progressWith(b, f, earnedIds(f));
}

/** The locked badges closest to unlocking — never a secret one, or one the site can't support yet */
export function nextBadges(earnedSet: Set<string>, totalXP = 0, engagement: EngagementStats = {}, count = 3): { badge: Achievement; progress: BadgeProgress }[] {
  const f = factsOf(totalXP, engagement);
  const earned = earnedIds(f);
  return ALL_BADGES
    .filter((b) => !earnedSet.has(b.id) && !b.secret && reachable(b))
    .map((badge) => ({ badge, progress: progressWith(badge, f, earned) }))
    // A first step (first review, first trip) counts as half done; one-off feats like
    // finishing a region are further off than their 0-or-1 progress suggests
    .map((x) => ({ ...x, score: x.progress.need > 1 ? x.progress.have / x.progress.need : x.badge.rule.kind === "count" ? 0.5 : 0.2 }))
    .sort((a, b) => b.score - a.score || a.progress.need - b.progress.need)
    .slice(0, count)
    .map(({ badge, progress }) => ({ badge, progress }));
}
