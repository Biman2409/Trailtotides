// Trail Mates beyond the friendship itself: chat, news, the Campfire, shared trips and finding
// company. The rules and words the server and the browser both need.
// Tables: supabase/migrations/20261230020000_trail_mates_stages.sql

export const MAX_MESSAGE = 1000;
export const MAX_COMPANY_NOTE = 200;

export interface Face { username: string; name: string; avatarId: number | null; avatarUrl: string | null }
export interface AdventureCard { slug: string; name: string; image: string; line: string }

export interface ChatMessage {
  id: string;
  mine: boolean;
  kind: "text" | "adventure" | "group";
  body: string;
  at: string;
  adventure?: AdventureCard;
  /** null when the group has been closed since. `joined`: you're in it. */
  group?: { code: string; name: string; people: number; joined: boolean } | null;
}
export interface ChatThread { other: Face; mates: boolean; /** The friendship, for ending it. null once it's over. */ mateId: string | null; open: boolean; messages: ChatMessage[]; /** There are older ones */ more: boolean }
export interface ChatSummary { other: Face; mates: boolean; last: string; at: string | null; unread: number }

/** One of your Group Match groups, as listed at Trail Mates */
export interface MateGroup {
  code: string; name: string; mine: boolean;
  people: { name: string; face: Face | null }[];
  /** The adventure most of them want */
  lead: (AdventureCard & { yes: number }) | null;
  picks: number;
  /** Suggestions you haven't voted on */
  toVote: number;
  /** Adventures everyone in it is ready for */
  ready: number;
  /** Where they're going, once it's settled. `when` is the countdown. */
  trip: (AdventureCard & { start: string; when: string; over: boolean }) | null;
  /** Messages in the group you haven't seen */
  unread: number;
}
export interface GroupInvite { code: string; name: string; people: number; full: boolean; from: Face; at: string }
export interface MateGroups { groups: MateGroup[]; invites: GroupInvite[] }
/** A mate as the invite list shows them */
export interface Invitee { face: Face; state: "free" | "asked" | "in" }
/** Someone looking for company, on the Groups page */
export interface CompanyPost { id: string; who: Face; mine: boolean; mates: boolean; adventure: AdventureCard; month: string; note: string }
/** What a mate's card says beyond their name */
export interface MateExtra { rank: string | null; done: number; both: number; wish: AdventureCard | null }

/** Someone you could ask to be mates: found by name, or in a group with you */
export interface Found { face: Face; relation: "none" | "sent" | "received" | "mates"; group?: string }

/** Where a group has got to, in one line */
export function groupLine(g: Pick<MateGroup, "people" | "lead" | "picks"> & Partial<Pick<MateGroup, "trip">>): string {
  const n = g.people.length;
  if (g.trip) return g.trip.over ? `Back from ${g.trip.name}. How was it?` : `${g.trip.name}: ${g.trip.when.toLowerCase()}`;
  if (n < 2) return "Just you so far. Invite someone.";
  if (!g.picks) return "Nothing on the list yet. Suggest an adventure.";
  if (!g.lead?.yes) return `${g.picks} ${g.picks === 1 ? "idea" : "ideas"}, no votes yet`;
  return g.lead.yes >= n ? `Everyone's in for ${g.lead.name}` : `${g.lead.name} leads, ${g.lead.yes} of ${n} in`;
}

export type NewsKind = "accepted" | "photo_like" | "review_like" | "photo_comment" | "review_comment" | "kudos" | "together_ask" | "together_yes"
  | "moment_comment" | "group_join" | "group_pick" | "group_trip" | "challenge_ask" | "challenge_join" | "story_like" | "story_comment";
export interface NewsItem {
  id: string; kind: NewsKind; who: string; face: Face | null; adventure: string | null; /** The group it happened in */ group?: string; href: string; at: string; fresh: boolean;
  /** A shared trip still waiting for your answer */
  answer?: string;
}

/** News as an email tells it: the same thing from several people is one line */
export interface NewsLine { kind: NewsKind; who: string; text: string; href: string; face: Face | null }
const TOGETHER_NEWS: NewsKind[] = ["photo_like", "review_like", "story_like", "photo_comment", "review_comment", "story_comment", "moment_comment", "kudos", "group_join", "group_pick"];

export function newsLines(items: NewsItem[]): NewsLine[] {
  const piles = new Map<string, NewsItem[]>();
  for (const i of items) {
    const key = TOGETHER_NEWS.includes(i.kind) ? [i.kind, i.adventure, i.group, i.href].join("|") : i.id;
    piles.set(key, [...(piles.get(key) ?? []), i]);
  }
  return [...piles.values()].map((pile) => {
    const [i] = pile, names = [...new Set(pile.map((p) => p.who))], others = names.length - 1;
    // Likes never say whose they are, so they can only be counted
    const who = i.kind.endsWith("_like") ? (pile.length > 1 ? `${pile.length} people` : i.who) : others ? `${i.who} and ${others} other${others === 1 ? "" : "s"}` : i.who;
    return { kind: i.kind, who, text: newsText(i.kind, i.adventure, i.group), href: i.href, face: i.face };
  });
}

/** The hours around the daily job (02:30 UTC in vercel.json, 8 am in India; Vercel may run it up to an hour off) */
export const isRoundUpTime = (at: Date) => at.getUTCHours() >= 2 && at.getUTCHours() < 4;

/** What a news item says after the name */
export function newsText(kind: NewsKind, adventure: string | null, group = "your group"): string {
  const on = adventure ? ` of ${adventure}` : "";
  switch (kind) {
    case "accepted": return "is now your Trail Mate. Say hello.";
    case "photo_like": return `liked your photo${on}.`;
    case "review_like": return `liked your review${on}.`;
    case "story_like": return `liked your story${adventure ? ` “${adventure}”` : ""}.`;
    case "story_comment": return `commented on your story${adventure ? ` “${adventure}”` : ""}.`;
    case "photo_comment": return `commented on your photo${on}.`;
    case "review_comment": return `commented on your review${on}.`;
    case "kudos": return adventure ? `gave you kudos for ${adventure}.` : "gave you kudos.";
    case "together_ask": return `says you did ${adventure ?? "an adventure"} together. Were you there?`;
    case "together_yes": return `agrees: you did ${adventure ?? "it"} together. It's on both your profiles.`;
    case "moment_comment": return `commented on your ${adventure ?? "adventure"} trip.`;
    case "group_join": return `joined ${group}.`;
    case "group_pick": return `suggested ${adventure ?? "an adventure"} for ${group}. Vote on it.`;
    case "group_trip": return `set the trip for ${group}${adventure ? `: ${adventure}` : ""}. Start packing.`;
    case "challenge_ask": return "challenged you. Are you in?";
    case "challenge_join": return "is in on your challenge.";
  }
}

export interface CampfireItem {
  id: string;
  kind: "trip" | "together" | "photo" | "review" | "story" | "company";
  who: Face;
  mine: boolean;
  /** Who they went with, for "together" */
  with?: { name: string; username: string | null };
  at: string;
  adventure?: AdventureCard;
  title?: string;
  text?: string;
  images?: string[];
  href: string;
  rating?: number;
  month?: string;
  /** Hearts for one photo or review, kudos for a trip. Missing where there's nothing to give. */
  cheers?: { target: string; count: number; on: boolean };
  /** Comments, on trips, photos and reviews. A set of photos has none of its own. */
  comments?: number;
}
/** `next`: where the older ones start, or null at the end */
export interface CampfirePage { items: CampfireItem[]; next: string | null }

const MONTHS_AHEAD = 18;
const firstOf = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
export const thisMonth = (now = new Date()) => firstOf(now);

/** The months someone can look for company in: this one and the next year and a half */
export function monthChoices(now = new Date()): string[] {
  return Array.from({ length: MONTHS_AHEAD }, (_, i) => firstOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1))));
}
export const monthLabel = (month: string) => new Date(`${month}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export const GROUPS = "/trail-mates/groups";
/** The start-a-group form with a mate, and maybe an adventure, already picked */
export const planHref = (username: string, slug?: string) => `${GROUPS}?with=${encodeURIComponent(username)}${slug ? `&about=${slug}` : ""}#start`;
export const inviteHref = (code: string) => `/trail-mates/invite/${code}`;
export const chatHref = (username: string) => `/trail-mates/chat/${encodeURIComponent(username)}`;
/** Opens someone's profile with the request form ready to ask about an adventure */
export const askHref = (username: string, slug: string, why: "done" | "company") => `/people/${encodeURIComponent(username)}?${why}=${slug}`;

/** The latest messages, with whatever was already loaded before them. Keeps a chat whole while new
 *  ones arrive and push older ones out of the latest page. */
export function joinOlder<T extends { id: string; at: string }>(had: T[], latest: T[]): T[] {
  if (!latest.length) return [];
  const ids = new Set(latest.map((m) => m.id)), start = Date.parse(latest[0].at);
  return [...had.filter((m) => !ids.has(m.id) && Date.parse(m.at) <= start), ...latest];
}

/** One line for the list of chats */
export function preview(kind: string, body: string, mine: boolean): string {
  const said = kind === "adventure" ? "Shared an adventure" : kind === "group" ? "Sent a group invite" : body.replace(/\s+/g, " ").trim();
  return mine ? `You: ${said}` : said;
}

/** Several photos of one adventure, shared in one go, read as one thing at the Campfire */
export function groupPhotos<T extends { user_id: string; slug: string; created_at: string }>(photos: T[]): T[][] {
  const groups: T[][] = [];
  for (const p of photos) {
    const g = groups.find((x) => x[0].user_id === p.user_id && x[0].slug === p.slug && Math.abs(Date.parse(x[0].created_at) - Date.parse(p.created_at)) < 86400_000);
    if (g) g.push(p); else groups.push([p]);
  }
  return groups;
}
