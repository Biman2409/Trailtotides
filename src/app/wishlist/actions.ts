"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { changedSlugs, listFrom } from "@/lib/userLists";

const BUCKET = "wishlists";
const MAX_SAVED = 500;
const path = (userId: string) => `${userId}.json`;

async function userId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** null when it couldn't be read, which is not the same as an empty wishlist */
export async function loadWishlist(): Promise<string[] | null> {
  const id = await userId();
  if (!id) return [];
  return listFrom<string>(await createAdminClient().storage.from(BUCKET).download(path(id)));
}

/**
 * Adds and removes against the saved list, never replacing it with the browser's copy: a stale tab
 * or a failed load can't wipe what was saved elsewhere. Returns the new list, or null if not saved.
 */
export async function changeWishlist(add: string[], remove: string[] = []): Promise<string[] | null> {
  const id = await userId();
  if (!id) return null;
  const current = await loadWishlist();
  if (!current) return null;
  const slugs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,120}$/.test(s)) : []);
  const next = changedSlugs(current, slugs(add), slugs(remove)).slice(0, MAX_SAVED);
  const blob = new Blob([JSON.stringify(next)], { type: "application/json" });
  const { error } = await createAdminClient().storage.from(BUCKET).upload(path(id), blob, { upsert: true, contentType: "application/json" });
  return error ? null : next;
}
