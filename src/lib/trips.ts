// A group's trip: the days it could start on, the one it settles on, who's packing what, and the
// group's chat. The rules and words the server and the browser both need.
// Tables: supabase/migrations/20261230030000_trail_mates_plans.sql
import type { AdventureCard } from "@/lib/mates";

export const MAX_DATES = 8;
export const MAX_ITEMS = 40;
export const MAX_ITEM = 60;
/** What one person can bring for everyone. Your own kit is on the adventure's page. */
export const SHARED_KIT = ["First-aid kit", "Power bank", "Water purification tablets", "Spare headlamp", "Snacks to share", "Sunscreen", "Rubbish bags", "Playing cards"];

export type Phase = { at: "before"; days: number } | { at: "during"; day: number } | { at: "after" };
export interface GroupDate { id: string; day: string; yes: string[]; canRemove: boolean }
export interface PackItem { id: string; item: string; taker: string | null; done: boolean; canRemove: boolean }
export interface GroupMessage { id: string; from: string; body: string; at: string }
/** After the trip: a mate from the group you could share a stamp with */
export interface TripMate { username: string; name: string; done: boolean; stamp: "none" | "asked" | "yes" }

/** Everything on a group's page beyond who's in it and what's on the list. People go by their id in the group. */
export interface GroupPlan {
  today: string;
  trip: (AdventureCard & { start: string; length: number; phase: Phase; when: string }) | null;
  dates: GroupDate[];
  packing: PackItem[];
  /** `open` is false until you've said you're 18 or over, as in Trail Mates chats */
  chat: { open: boolean; messages: GroupMessage[]; more: boolean; unread: number };
  after: { done: boolean; mates: TripMate[] } | null;
}

/** "9 days" → 9, "2–3 days" → 3 */
export const daysLong = (text: string) => Math.max(1, ...(text.match(/\d+/g) ?? ["1"]).map(Number));

const DAY = 86400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
/** Days are plain "2027-03-01" dates, in India's time */
export function phaseOf(start: string, length: number, today: string): Phase {
  const gone = Math.round((at(today) - at(start)) / DAY);
  if (gone < 0) return { at: "before", days: -gone };
  return gone < length ? { at: "during", day: gone + 1 } : { at: "after" };
}

export function countdown(p: Phase): string {
  if (p.at === "after") return "Back home";
  if (p.at === "during") return p.day === 1 ? "Starts today" : `Day ${p.day} on the trail`;
  return p.days === 1 ? "Tomorrow" : `${p.days} days to go`;
}

export const dayLabel = (day: string) => new Date(at(day)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The day most people can make, earliest first among equals */
export function bestDate<T extends Pick<GroupDate, "day" | "yes">>(dates: T[]): T | null {
  return [...dates].sort((a, b) => b.yes.length - a.yes.length || a.day.localeCompare(b.day))[0] ?? null;
}

/** A day that can be offered: from today to two years out */
export function offerable(day: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(at(day)) && new Date(at(day)).toISOString().startsWith(day) && day >= today && at(day) - at(today) <= 730 * DAY;
}
