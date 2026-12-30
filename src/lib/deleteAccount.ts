// Deleting an account, for the button in Settings and for the admin panel. Most database rows go
// with the account (their foreign keys cascade); everything that doesn't is handled here.
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteAccountFiles } from "./deleteAccountFiles";

const STORY_IMAGES = "story-submissions";
const COMMENTS = "story-comments";

/** The files in our own story photo bucket that a story uses, from the addresses in its text */
export function storyImages(story: unknown): string[] {
  const text = JSON.stringify(story) ?? "";
  return [...new Set([...text.matchAll(/\/story-submissions\/(\d+-[a-z0-9]+\.(?:jpg|png|webp))/g)].map((m) => m[1]))];
}

type Box = ReturnType<SupabaseClient["storage"]["from"]>;
async function listAll(box: Box, folder: string): Promise<string[]> {
  const names: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await box.list(folder, { limit: 1000, offset });
    if (error) throw error;
    names.push(...data.map((f) => f.name));
    if (data.length < 1000) return names;
  }
}

/** Comments on stories are one file each, with the writer's account id inside */
async function deleteStoryComments(admin: SupabaseClient, userId: string) {
  const box = admin.storage.from(COMMENTS);
  const folders = (await listAll(box, "")).filter((n) => !n.endsWith(".json"));
  const paths = (await Promise.all(folders.map(async (f) => (await listAll(box, f)).map((n) => `${f}/${n}`)))).flat();
  const mine: string[] = [];
  for (let i = 0; i < paths.length; i += 20) {
    await Promise.all(paths.slice(i, i + 20).map(async (p) => {
      const { data } = await box.download(p);
      try { if (data && JSON.parse(await data.text()).userId === userId) mine.push(p); } catch { /* not a comment */ }
    }));
  }
  if (mine.length) { const { error } = await box.remove(mine); if (error) throw error; }
}

async function deleteStories(admin: SupabaseClient, stories: { id: string; slug: string }[]) {
  if (!stories.length) return;
  const { error } = await admin.from("stories").delete().in("id", stories.map((s) => s.id));
  if (error) throw error;
  await clearAfterStories(admin, stories);
}

/** What deleted stories leave in Storage: their backup copies and their photos */
export async function clearAfterStories(admin: SupabaseClient, stories: { slug: string }[]) {
  // The backup copies too, or the stories would come back if the database couldn't be reached
  const { error: backup } = await admin.storage.from("story-data").remove(stories.map((s) => `stories/${s.slug}.json`));
  if (backup) throw backup;
  const images = storyImages(stories);
  if (!images.length) return;
  // Someone else's story may use the same picture: those stay
  const { data: others, error: failed } = await admin.from("stories").select("hero_image, body, author_avatar");
  if (failed) throw failed;
  const used = new Set(storyImages(others));
  const gone = images.filter((i) => !used.has(i));
  if (gone.length) { const { error: e } = await admin.storage.from(STORY_IMAGES).remove(gone); if (e) throw e; }
}

export interface Deleted {
  /** Pages that showed something of theirs and need refreshing */
  pages: string[];
  /** Something was left behind after the account itself had gone; the details are in the log */
  leftovers: boolean;
}

/** Deletes an account and everything it posted. Throws if the account itself couldn't be deleted. */
export async function deleteAccount(admin: SupabaseClient, userId: string): Promise<Deleted> {
  // What only the account links to is looked up first; not knowing it means stopping, not guessing
  const [photos, reviews, stories] = await Promise.all([
    admin.from("adventure_photos").select("path, slug").eq("user_id", userId),
    admin.from("reviews").select("adventure_slug").eq("user_id", userId),
    admin.from("stories").select("*").eq("submitted_by", userId),
  ]);
  for (const r of [photos, reviews, stories]) if (r.error) throw r.error;

  // Leaving their groups first hands each one to the next member. Deleting the owner's account
  // would otherwise delete the group for everybody in it.
  const { error: groups } = await admin.from("match_group_members").delete().eq("user_id", userId);
  if (groups) throw groups;

  const { error } = await admin.auth.admin.deleteUser(userId);
  // Already gone, from a delete that stopped halfway: carry on and clear up the rest
  if (error && error.code !== "user_not_found") throw error;

  let leftovers = false;
  const clear = async (what: string, job: () => PromiseLike<unknown>) => {
    try { await job(); } catch (e) { leftovers = true; console.error(`account ${userId} deleted, but not its ${what}:`, e); }
  };
  await Promise.all([
    // It goes with the account; this is for a delete that stopped halfway before it did
    clear("profile", async () => { const { error: e } = await admin.from("profiles").delete().eq("id", userId); if (e) throw e; }),
    clear("files", () => deleteAccountFiles(admin, userId, photos.data!.map((p) => p.path))),
    clear("stories", () => deleteStories(admin, stories.data!)),
    clear("story comments", () => deleteStoryComments(admin, userId)),
  ]);

  const storyPages = stories.data!.length ? ["/", "/stories", "/sitemap.xml", ...stories.data!.map((s) => `/stories/${s.slug}`)] : [];
  return { leftovers, pages: [...new Set([...storyPages, ...[...reviews.data!.map((r) => r.adventure_slug), ...photos.data!.map((p) => p.slug)].map((s) => `/experiences/${s}`)])] };
}
