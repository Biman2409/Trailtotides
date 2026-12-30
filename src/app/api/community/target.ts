import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommunityKind } from "@/lib/community";
import { momentFor } from "@/lib/matesServer";

/** The photo or review a like is on */
export const targetSchema = z.object({ kind: z.enum(["photo", "review"]), id: z.uuid() });
/** Comments go on trips at the Campfire too, which get kudos instead of likes */
export const commentTarget = z.object({ kind: z.enum(["photo", "review", "moment"]), id: z.uuid() });

export const column = (kind: CommunityKind) => (kind === "photo" ? "photo_id" : kind === "review" ? "review_id" : "moment_id");

/** Whose it is and what it's about, for someone who may see it. Photos and reviews are public; trips are for mates. */
export async function commentable(admin: SupabaseClient, viewer: string, kind: CommunityKind, id: string): Promise<{ owners: string[]; slug?: string; blocked?: Set<string> } | null> {
  if (kind === "moment") {
    const m = await momentFor(admin, viewer, id);
    return m && { owners: m.owners, slug: m.slug, blocked: m.circle.blocked };
  }
  const owner = await ownerOf(admin, kind, id);
  return owner ? { owners: [owner] } : null;
}

/** Who posted it, or null if it isn't there (any more) */
export async function ownerOf(admin: SupabaseClient, kind: "photo" | "review", id: string): Promise<string | null> {
  const { data } = await admin.from(kind === "photo" ? "adventure_photos" : "reviews").select("user_id").eq("id", id).maybeSingle();
  return data?.user_id ?? null;
}
