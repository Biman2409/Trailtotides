// The two lists a member keeps on their account: adventures done and adventures wished for.
// A list that couldn't be read throws, so nobody mistakes a failed read for an empty list.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Trip { slug: string; /** The day they did it */ date: string; /** When it was logged; unknown for the oldest */ at?: string }

/** Everything they've done, latest first */
export async function tripsOf(admin: SupabaseClient, userId: string): Promise<Trip[]> {
  const { data, error } = await admin.from("trip_log").select("slug, done_on, logged_at").eq("user_id", userId).order("done_on", { ascending: false }).order("logged_at", { ascending: false });
  if (error) throw new Error(`trip log: ${error.message}`);
  return data.map((t) => ({ slug: t.slug, date: t.done_on, ...(t.logged_at && { at: t.logged_at }) }));
}

export interface Wish { slug: string; /** When they saved it */ at: string }

/** Everything they've saved, in the order they saved it */
export const wishesOf = async (admin: SupabaseClient, userId: string): Promise<string[]> => (await datedWishesOf(admin, userId)).map((w) => w.slug);

/** Adventures saved after they'd been done, for another go. One saved first and done later is a wish come true */
export const wishedAgain = (wishes: Wish[], trips: Trip[]): string[] =>
  wishes.filter((w) => trips.some((t) => t.slug === w.slug && Date.parse(w.at) > Date.parse(t.at ?? t.date))).map((w) => w.slug);

export async function datedWishesOf(admin: SupabaseClient, userId: string): Promise<Wish[]> {
  const { data, error } = await admin.from("wishlist_items").select("slug, saved_at").eq("user_id", userId).order("saved_at").order("slug");
  if (error) throw new Error(`wishlist: ${error.message}`);
  return data.map((w) => ({ slug: w.slug, at: w.saved_at }));
}

/** A day someone could have done a trip: a real date, not in the future */
export function pastDay(date: unknown, today: string): string | undefined {
  if (typeof date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(date) || date < "1950-01-01" || date > today) return undefined;
  const d = new Date(`${date}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date ? date : undefined;
}

/** Today in India, where most trips are, as YYYY-MM-DD */
export const todayHere = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** `list` with some slugs taken out and others added at the end, none twice */
export function changedSlugs(list: string[], add: string[] = [], remove: string[] = []): string[] {
  return [...new Set([...list, ...add])].filter((s) => !remove.includes(s) || add.includes(s));
}
