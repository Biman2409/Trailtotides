"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isAdventure } from "@/lib/matesServer";
import { pastDay, todayHere, tripsOf, type Trip } from "@/lib/userLists";

async function getAuthUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** null when it couldn't be read, which is not the same as no trips */
export async function loadTripLog(): Promise<Trip[] | null> {
  const userId = await getAuthUserId();
  if (!userId) return [];
  return tripsOf(createAdminClient(), userId).catch((e) => { console.error(e); return null; });
}

/** New trips become moments at the Campfire; taking one off the log takes its traces with it. The
 *  log is what matters, so a problem here is only noted. */
async function toCampfire(userId: string, added: string[], gone: string[]) {
  const admin = createAdminClient();
  const jobs = [];
  // One at a time: a trip that has its moment already mustn't stop the others
  for (const slug of added) jobs.push(admin.from("trail_moments").insert({ user_id: userId, slug }));
  if (gone.length) {
    for (const table of ["trail_moments", "ask_me"]) jobs.push(admin.from(table).delete().eq("user_id", userId).in("slug", gone));
    jobs.push(admin.from("done_together").delete().or(`asker_id.eq.${userId},other_id.eq.${userId}`).in("slug", gone));
  }
  for (const { error } of await Promise.all(jobs)) if (error && error.code !== "23505") console.error("campfire moment:", error.message);
}

/**
 * Adds, dates and removes trips one by one, so two changes at once can't undo each other. A trip
 * without a date is dated today if it's new and left alone if it's there already. Returns the new
 * log, or null if not saved.
 */
export async function changeTripLog(set: { slug: string; date?: string }[], remove: string[] = []): Promise<Trip[] | null> {
  const userId = await getAuthUserId();
  if (!userId || !Array.isArray(set) || !Array.isArray(remove)) return null;
  const admin = createAdminClient(), today = todayHere();
  const trips = [...new Map(set.filter((e) => typeof e?.slug === "string" && isAdventure(e.slug)).map((e) => [e.slug, pastDay(e.date, today)]))];
  const gone = remove.filter((s) => typeof s === "string" && /^[a-z0-9-]{1,120}$/.test(s));
  try {
    let added: string[] = [];
    if (trips.length) {
      const { data, error } = await admin.from("trip_log").upsert(trips.map(([slug, date]) => ({ user_id: userId, slug, done_on: date ?? today })), { onConflict: "user_id,slug", ignoreDuplicates: true }).select("slug");
      if (error) throw error;
      added = data.map((t) => t.slug);
      for (const [slug, date] of trips) {
        if (!date || added.includes(slug)) continue;
        const { error: failed } = await admin.from("trip_log").update({ done_on: date }).eq("user_id", userId).eq("slug", slug);
        if (failed) throw failed;
      }
    }
    if (gone.length) {
      const { error } = await admin.from("trip_log").delete().eq("user_id", userId).in("slug", gone);
      if (error) throw error;
    }
    await toCampfire(userId, added, gone);
    return await tripsOf(admin, userId);
  } catch (e) {
    console.error("changing the trip log:", e);
    return null;
  }
}
