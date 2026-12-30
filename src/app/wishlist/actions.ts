"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { wishesOf } from "@/lib/userLists";

const MAX_SAVED = 500;

async function userId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** null when it couldn't be read, which is not the same as an empty wishlist */
export async function loadWishlist(): Promise<string[] | null> {
  const id = await userId();
  if (!id) return [];
  return wishesOf(createAdminClient(), id).catch((e) => { console.error(e); return null; });
}

/** Adds and removes one by one, so two changes at once can't undo each other. Returns the new
 *  list, or null if not saved. */
export async function changeWishlist(add: string[], remove: string[] = []): Promise<string[] | null> {
  const id = await userId();
  if (!id) return null;
  const slugs = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,120}$/.test(s)))] : []);
  const admin = createAdminClient(), adding = slugs(add), gone = slugs(remove).filter((s) => !adding.includes(s));
  try {
    if (gone.length) {
      const { error } = await admin.from("wishlist_items").delete().eq("user_id", id).in("slug", gone);
      if (error) throw error;
    }
    if (adding.length) {
      const room = MAX_SAVED - (await wishesOf(admin, id)).length;
      if (room < 1) return null;
      const { error } = await admin.from("wishlist_items").upsert(adding.slice(0, room).map((slug) => ({ user_id: id, slug })), { onConflict: "user_id,slug", ignoreDuplicates: true });
      if (error) throw error;
    }
    return await wishesOf(admin, id);
  } catch (e) {
    console.error("changing the wishlist:", e);
    return null;
  }
}
