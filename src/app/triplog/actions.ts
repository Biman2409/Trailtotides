"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { listFrom } from "@/lib/userLists";

const BUCKET = "wishlists"; // reuse same bucket, different file

async function getAuthUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export type TripEntry = { slug: string; date: string; note?: string };

/** null when it couldn't be read, which is not the same as no trips */
export async function loadTripLog(): Promise<TripEntry[] | null> {
  const userId = await getAuthUserId();
  if (!userId) return [];
  return listFrom<TripEntry>(await createAdminClient().storage.from(BUCKET).download(`triplog-${userId}.json`));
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
  const changed = new Map(set.filter((e) => typeof e?.slug === "string").map((e) => [e.slug, e]));
  const next = [
    ...current.filter((e) => !remove.includes(e.slug)).map((e) => changed.get(e.slug) ?? e),
    ...[...changed.values()].filter((e) => !current.some((c) => c.slug === e.slug)),
  ];
  const blob = new Blob([JSON.stringify(next)], { type: "application/json" });
  const { error } = await createAdminClient().storage.from(BUCKET).upload(`triplog-${userId}.json`, blob, { upsert: true, contentType: "application/json" });
  return error ? null : next;
}
