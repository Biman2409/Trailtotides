import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommunityKind } from "@/lib/community";

/** The photo or review a like or comment is on */
export const targetSchema = z.object({ kind: z.enum(["photo", "review"]), id: z.uuid() });

export const column = (kind: CommunityKind) => (kind === "photo" ? "photo_id" : "review_id");

/** Who posted it, or null if it isn't there (any more) */
export async function ownerOf(admin: SupabaseClient, kind: CommunityKind, id: string): Promise<string | null> {
  const { data } = await admin.from(kind === "photo" ? "adventure_photos" : "reviews").select("user_id").eq("id", id).maybeSingle();
  return data?.user_id ?? null;
}
