// The files an account leaves in Storage, removed when the account is deleted. Database rows go
// with the account (their foreign keys cascade), but Storage has no such link, so without this a
// deleted person's profile photo, XP history, wishlist, trip log and badges stayed behind.
// Photos shared on adventure pages go too: their rows go with the account, so the images would be
// left with nothing pointing at them. Ask for their paths before deleting the account.
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTO_BUCKET } from "./photosServer";

function accountFiles(userId: string): { bucket: string; paths: string[] }[] {
  return [
    { bucket: "profile-avatars", paths: ["jpg", "png", "webp"].map((e) => `${userId}.${e}`) },
    { bucket: "user-data", paths: [`xp/${userId}.json`, `achievements/${userId}.json`, `xp-seen/${userId}.json`] },
    { bucket: "wishlists", paths: [`${userId}.json`, `triplog-${userId}.json`] },
  ];
}

/** Removes them; a file that was never created is simply skipped. Returns how many were removed. */
export async function deleteAccountFiles(admin: SupabaseClient, userId: string, photoPaths: string[]): Promise<number> {
  let removed = 0, failed: Error | null = null;
  for (const { bucket, paths } of [...accountFiles(userId), { bucket: PHOTO_BUCKET, paths: photoPaths }]) {
    if (!paths.length) continue;
    const { data, error } = await admin.storage.from(bucket).remove(paths);
    // Carry on with the rest, then say so
    if (error) failed = error;
    removed += data?.length ?? 0;
  }
  if (failed) throw failed;
  return removed;
}
