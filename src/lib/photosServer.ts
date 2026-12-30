// Traveller photos on the server: rows in `adventure_photos`, images in the bucket of the same name.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommunityCounts, CommunityKind } from "./community";

export const PHOTO_BUCKET = "adventure-photos";

export interface PhotoRow {
  id: string;
  slug: string;
  user_id: string;
  username: string;
  avatar_id: number | null;
  caption: string;
  url: string;
  path: string;
  created_at: string;
}

/** Someone's own photos, newest first (all adventures, or just one) */
export async function photosBy(admin: SupabaseClient, userId: string, slug?: string): Promise<PhotoRow[]> {
  let q = admin.from("adventure_photos").select("*").eq("user_id", userId);
  if (slug) q = q.eq("slug", slug);
  const { data, error } = await q.order("created_at", { ascending: false });
  if (error) { console.error("photos by user:", error); return []; }
  return data as PhotoRow[];
}

/** Like and comment totals. A failure shows zeros rather than hiding the photos or reviews. */
export async function communityCounts(admin: SupabaseClient, kind: Exclude<CommunityKind, "moment">, ids: string[], viewer?: string): Promise<Map<string, CommunityCounts>> {
  const map = new Map<string, CommunityCounts>();
  if (!ids.length) return map;
  const { data, error } = await admin.rpc("community_counts", { p_photos: kind === "photo", p_ids: ids, p_viewer: viewer ?? null });
  if (error) console.error("community counts:", error);
  for (const r of (data ?? []) as { id: string; likes: number; comments: number; liked: boolean }[]) {
    map.set(r.id, { likes: Number(r.likes), comments: Number(r.comments), liked: r.liked });
  }
  return map;
}

export const NO_COUNTS: CommunityCounts = { likes: 0, liked: false, comments: 0 };
