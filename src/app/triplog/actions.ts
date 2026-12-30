"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isAdventure } from "@/lib/matesServer";
import { listFrom } from "@/lib/userLists";

const BUCKET = "wishlists"; // reuse same bucket, different file

async function getAuthUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export type TripEntry = { slug: string; date: string; note?: string; /** When it was logged. Set here, never taken from the browser. */ at?: string };

/** null when it couldn't be read, which is not the same as no trips */
export async function loadTripLog(): Promise<TripEntry[] | null> {
  const userId = await getAuthUserId();
  if (!userId) return [];
  return listFrom<TripEntry>(await createAdminClient().storage.from(BUCKET).download(`triplog-${userId}.json`));
}

/** New trips become moments at the Campfire; taking one off the log takes its traces with it. The
 *  log is what matters, so a problem here is only noted. */
async function toCampfire(userId: string, added: string[], removed: string[]) {
  const admin = createAdminClient();
  const jobs = [];
  const real = added.filter(isAdventure).map((slug) => ({ user_id: userId, slug }));
  // One at a time: a trip that has its moment already mustn't stop the others
  for (const moment of real) jobs.push(admin.from("trail_moments").insert(moment));
  const gone = removed.filter(isAdventure);
  if (gone.length) {
    for (const table of ["trail_moments", "ask_me"]) jobs.push(admin.from(table).delete().eq("user_id", userId).in("slug", gone));
    jobs.push(admin.from("done_together").delete().or(`asker_id.eq.${userId},other_id.eq.${userId}`).in("slug", gone));
  }
  for (const { error } of await Promise.all(jobs)) if (error && error.code !== "23505") console.error("campfire moment:", error.message);
}

/**
 * Adds (or updates) and removes trips against the saved log, never replacing it with the browser's
 * copy: a stale tab or a failed load can't wipe it. Returns the new log, or null if not saved.
 */
export async function changeTripLog(set: TripEntry[], remove: string[] = []): Promise<TripEntry[] | null> {
  const userId = await getAuthUserId();
  if (!userId) return null;
  const current = await loadTripLog();
  if (!current) return null;
  const changed = new Map(set.filter((e) => typeof e?.slug === "string").map(({ slug, date, note }) => {
    const old = current.find((c) => c.slug === slug), at = old ? old.at : new Date().toISOString();
    return [slug, { slug, date, note, ...(at && { at }) } as TripEntry];
  }));
  const next = [
    ...current.filter((e) => !remove.includes(e.slug)).map((e) => changed.get(e.slug) ?? e),
    ...[...changed.values()].filter((e) => !current.some((c) => c.slug === e.slug)),
  ];
  const blob = new Blob([JSON.stringify(next)], { type: "application/json" });
  const { error } = await createAdminClient().storage.from(BUCKET).upload(`triplog-${userId}.json`, blob, { upsert: true, contentType: "application/json" });
  if (error) return null;
  await toCampfire(userId, [...changed.keys()].filter((s) => !current.some((c) => c.slug === s)), remove);
  return next;
}
