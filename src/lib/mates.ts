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
  /** null when the group has been closed since */
  group?: { code: string; name: string; people: number } | null;
}
export interface ChatThread { other: Face; mates: boolean; open: boolean; messages: ChatMessage[] }
export interface ChatSummary { other: Face; mates: boolean; last: string; at: string | null; unread: number }

export type NewsKind = "accepted" | "photo_like" | "review_like" | "photo_comment" | "review_comment" | "kudos" | "together_ask" | "together_yes";
export interface NewsItem {
  id: string; kind: NewsKind; who: string; face: Face | null; adventure: string | null; href: string; at: string; fresh: boolean;
  /** A shared trip still waiting for your answer */
  answer?: string;
}

/** What a news item says after the name */
export function newsText(kind: NewsKind, adventure: string | null): string {
  const on = adventure ? ` of ${adventure}` : "";
  switch (kind) {
    case "accepted": return "is now your Trail Mate. Say hello.";
    case "photo_like": return `liked your photo${on}.`;
    case "review_like": return `liked your review${on}.`;
    case "photo_comment": return `commented on your photo${on}.`;
    case "review_comment": return `commented on your review${on}.`;
    case "kudos": return adventure ? `gave you kudos for ${adventure}.` : "gave you kudos.";
    case "together_ask": return `says you did ${adventure ?? "an adventure"} together. Were you there?`;
    case "together_yes": return `agrees: you did ${adventure ?? "it"} together. It's on both your profiles.`;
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
}

const MONTHS_AHEAD = 18;
const firstOf = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
export const thisMonth = (now = new Date()) => firstOf(now);

/** The months someone can look for company in: this one and the next year and a half */
export function monthChoices(now = new Date()): string[] {
  return Array.from({ length: MONTHS_AHEAD }, (_, i) => firstOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1))));
}
export const monthLabel = (month: string) => new Date(`${month}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export const chatHref = (username: string) => `/trail-mates/chat/${encodeURIComponent(username)}`;
/** Opens someone's profile with the request form ready to ask about an adventure */
export const askHref = (username: string, slug: string, why: "done" | "company") => `/people/${encodeURIComponent(username)}?${why}=${slug}`;

/** One line for the list of chats */
export function preview(kind: string, body: string, mine: boolean): string {
  const said = kind === "adventure" ? "Shared an adventure" : kind === "group" ? "Started a plan" : body.replace(/\s+/g, " ").trim();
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
