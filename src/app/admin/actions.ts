"use server";

import { createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { logAdmin } from "@/lib/adminLog";
import { callbackLink } from "@/lib/authLinks";
import { sendPasswordResetEmail, sendStoryLiveEmail } from "@/lib/email";
import { faceOf } from "@/lib/peopleServer";
import { clearAfterStories, deleteAccount } from "@/lib/deleteAccount";
import { STORY_LIMITS } from "@/lib/storyView";
import { z } from "zod";
import { aceTotal } from "@/lib/ace";
import { seatAce } from "@/lib/matchGroups";
import { acesOf } from "@/lib/personPage";
import { PHOTO_BUCKET, type PhotoRow } from "@/lib/photosServer";

/** What the admin page shows when the database refuses; the technical reason goes to the log */
function notDone(error: { message: string }) {
  console.error("admin action failed:", error.message);
  return "That didn't go through. Reload the page to see where things stand, then try again.";
}

export async function updateUserRole(userId: string, role: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", userId).select("id");
  if (error) return { error: notDone(error) };
  // Roles live on the profile row; an account without one has nothing to update
  if (!data?.length) return { error: "This account has no profile row, so its role can't be changed here." };
  revalidatePath("/admin");
  await logAdmin(`Changed the role to ${role} for`, userId);
  return { success: true };
}

export async function deleteUser(userId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  let gone;
  try {
    gone = await deleteAccount(createAdminClient(), userId);
  } catch (e) {
    return { error: notDone(e as { message: string }) };
  }
  for (const page of ["/admin", ...gone.pages]) revalidatePath(page);
  await logAdmin("Deleted an account", "");
  if (gone.leftovers) return { error: "The account is deleted, but some of its files or posts couldn't be removed. Reload this page and tell whoever looks after the site." };
  return { success: true };
}

export async function banUser(userId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876600h" }); // ~100 years
  if (error) return { error: notDone(error) };
  // Nobody can open a banned person's profile, so their name stops being a link too
  // Nor should anything they sent keep a number on someone's menu with nothing behind it
  const cleared = await Promise.all([
    admin.from("member_privacy").upsert({ user_id: userId, visibility: "private" }, { onConflict: "user_id" }),
    admin.from("trail_mates").delete().eq("requester_id", userId).eq("status", "pending"),
    admin.from("mate_messages").update({ read_at: new Date().toISOString() }).eq("sender_id", userId).is("read_at", null),
    admin.from("notifications").delete().eq("actor_id", userId),
  ]);
  for (const { error: e } of cleared) if (e) console.error("clearing up after a ban:", e.message);
  revalidatePath("/admin");
  await logAdmin("Banned", userId);
  return { success: true };
}

export async function unbanUser(userId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (error) return { error: notDone(error) };
  revalidatePath("/admin");
  await logAdmin("Lifted the ban on", userId);
  return { success: true };
}

export async function sendPasswordReset(email: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  // The same email people get when they ask for it themselves
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
  if (error) return { error: notDone(error) };
  const sent = await sendPasswordResetEmail(email, await callbackLink(data.properties.hashed_token, "recovery", "/auth/reset-password"));
  if ("error" in sent) {
    console.error("admin password reset email failed:", sent.error);
    return { error: "The email didn't go out, so they have no link yet. Try again in a moment." };
  }
  await logAdmin("Sent a password reset link", "");
  return { success: true };
}

export async function deleteMessage(messageId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const supabase = createAdminClient();
  const { error } = await supabase.from("contact_messages").delete().eq("id", messageId);
  if (error) return { error: notDone(error) };
  revalidatePath("/admin");
  await logAdmin("Deleted a contact message", "");
  return { success: true };
}

/** Every saved page a story shows on */
function refreshStory(slug: string) {
  for (const path of ["/", "/stories", `/stories/${slug}`, "/sitemap.xml"]) revalidatePath(path);
}

/** A copy of a published story for when the database can't be reached. The database row is what counts,
 *  so a problem here is only noted. */
async function backUpStory(story: { slug: string }) {
  const { error } = await createAdminClient().storage.from("story-data").upload(`stories/${story.slug}.json`, new TextEncoder().encode(JSON.stringify(story)), { contentType: "application/json", upsert: true });
  if (error) console.error("backing up a story:", error);
}

const storyEdit = z.object({
  title: z.string().trim().min(1, "Give it a title.").max(STORY_LIMITS.title),
  excerpt: z.string().trim().min(1, "It needs a hook.").max(STORY_LIMITS.excerpt, `Keep the hook under ${STORY_LIMITS.excerpt} characters.`),
  body: z.string().trim().min(1, "The story is empty.").max(STORY_LIMITS.body),
  region: z.string().trim().min(1, "Say where it happened.").max(100),
  date: z.string().trim().min(1, "Say when it happened.").max(50),
});

/** Typos and trims, before or after it's published. The web address stays, so shared links keep working. */
export async function editStory(id: string, changes: z.infer<typeof storyEdit>) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const parsed = storyEdit.safeParse(changes);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = createAdminClient();
  const { data: before, error: missing } = await supabase.from("stories").select("region, tags").eq("id", id).maybeSingle();
  if (missing) return { error: notDone(missing) };
  if (!before) return { error: "That story is gone. Reload the page." };
  // The place is one of the hashtags too
  const tags = (before.tags as string[] | null)?.map((t) => (t === before.region ? parsed.data.region : t));
  const { data, error } = await supabase.from("stories").update({ ...parsed.data, tags, updated_at: new Date().toISOString() }).eq("id", id).select().single();
  if (error) return { error: notDone(error) };
  if (data.status === "published") { await backUpStory(data); refreshStory(data.slug); }
  revalidatePath("/admin");
  await logAdmin("Edited the story", data.slug);
  return { success: true };
}

export async function updateStoryStatus(id: string, status: "approved" | "rejected") {
  const authError = await requireAdmin();
  if (authError) return authError;
  const supabase = createAdminClient();
  // The `stories` table has a CHECK constraint allowing only
  // 'published' | 'draft' | 'pending' — "draft" stands in for "rejected".
  const targetStatus = status === "approved" ? "published" : "draft";

  const { data: before } = await supabase.from("stories").select("status").eq("id", id).maybeSingle();
  const { data, error } = await supabase
    .from("stories")
    .update({ status: targetStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) return { error: notDone(error) };

  if (status === "approved") await backUpStory(data);
  // A story taken down after approval must leave the fallback copy too
  if (status === "rejected" && data) {
    await supabase.storage.from("story-data").remove([`stories/${data.slug}.json`]).catch(() => {});
  }

  revalidatePath("/admin");
  refreshStory(data.slug);
  // The first time it goes up, whoever wrote it hears the good news
  if (status === "approved" && before?.status === "pending" && data.submitted_by) after(() => tellAuthor(data));
  await logAdmin(status === "approved" ? "Published the story" : "Took down the story", data.slug);
  return { success: true };
}

async function tellAuthor(story: { submitted_by: string; title: string; slug: string; hero_image: string }) {
  const { data: { user } } = await createAdminClient().auth.admin.getUserById(story.submitted_by);
  if (!user?.email) return;
  const sent = await sendStoryLiveEmail(user.email, { hello: faceOf(user, null).name.split(/\s+/)[0], title: story.title, slug: story.slug, image: story.hero_image });
  if ("error" in sent) console.error("story live email:", sent.error);
}

export async function deleteStory(id: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("stories").delete().eq("id", id).select("*");
  if (error) return { error: notDone(error) };
  for (const { slug } of data) refreshStory(slug);
  // The backup copy goes too, or the story would come back if the database couldn't be reached
  try { await clearAfterStories(supabase, data); } catch (e) {
    console.error("clearing up after a story:", e);
    return { error: "The story is deleted, but its photo or backup copy couldn't be removed. Reload this page and tell whoever looks after the site." };
  }
  revalidatePath("/admin");
  await logAdmin("Deleted the story", data.map((s) => s.slug).join(", "));
  return { success: true };
}

// ── Reviews ───────────────────────────────────────────────────────────────────

export async function adminGetAllReviews() {
  const authError = await requireAdmin();
  if (authError) return { reviews: [], error: authError.error };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reviews")
    .select("id, adventure_slug, username, rating, body, created_at, user_id")
    .order("created_at", { ascending: false });
  if (error) return { reviews: [], error: notDone(error) };
  return { reviews: data ?? [] };
}

export async function adminDeleteReview(reviewId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const admin = createAdminClient();
  const { data: deleted, error } = await admin.from("reviews").delete().eq("id", reviewId).select("adventure_slug");
  if (error) return { error: notDone(error) };
  deleted?.forEach((r) => revalidatePath(`/experiences/${r.adventure_slug}`));
  await logAdmin("Deleted a review on", deleted?.map((r) => r.adventure_slug).join(", "));
  return { success: true };
}

// ── Photos ────────────────────────────────────────────────────────────────────

export async function adminGetAllPhotos(): Promise<{ photos: PhotoRow[] }> {
  const authError = await requireAdmin();
  if (authError) return { photos: [] };
  const { data, error } = await createAdminClient().from("adventure_photos").select("*").order("created_at", { ascending: false });
  if (error) console.error("admin photos:", error);
  return { photos: (data ?? []) as PhotoRow[] };
}

export async function adminDeletePhoto(photoId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const admin = createAdminClient();
  // Off the list first (likes and comments go with it), then the file
  const { data, error } = await admin.from("adventure_photos").delete().eq("id", photoId).select("path, slug");
  if (error) return { error: notDone(error) };
  await admin.storage.from(PHOTO_BUCKET).remove(data.map((p) => p.path));
  await logAdmin("Deleted a photo on", data.map((p) => p.slug).join(", "));
  return { success: true };
}

// ── Comments on photos and reviews ────────────────────────────────────────────

export interface AdminComment { id: string; user_id: string; username: string; body: string; created_at: string; kind: "photo" | "review"; slug: string }

export async function adminGetAllComments(): Promise<{ comments: AdminComment[] }> {
  const authError = await requireAdmin();
  if (authError) return { comments: [] };
  const { data, error } = await createAdminClient()
    .from("community_comments")
    .select("id, user_id, username, body, created_at, photo_id, adventure_photos(slug), reviews(adventure_slug)")
    // Comments on Campfire trips are between mates: they only reach us through a report
    .is("moment_id", null)
    .order("created_at", { ascending: false });
  if (error) { console.error("admin comments:", error); return { comments: [] }; }
  // Each comment is on one photo or one review; the client types those joins as lists
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  return {
    comments: data.map(({ photo_id, adventure_photos, reviews, ...r }) => ({
      ...r,
      kind: photo_id ? "photo" as const : "review" as const,
      slug: one(adventure_photos)?.slug ?? one(reviews)?.adventure_slug ?? "",
    })),
  };
}

export async function adminDeleteComment(commentId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const { error } = await createAdminClient().from("community_comments").delete().eq("id", commentId);
  if (error) return { error: notDone(error) };
  await logAdmin("Deleted a comment", "");
  return { success: true };
}

// ── Group Match ────────────────────────────────────────────────────────────────
// Admins see every group (the service role reads past the members-only rules) and can step in:
// reset a leaked invite link, remove someone, or delete a group outright.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AdminGroup = {
  id: string; name: string; code: string; created_at: string; owner_id: string;
  members: { user_id: string; name: string; joined_at: string; updated_at: string; ace_total: number }[];
  picks: { slug: string; added_by: string; created_at: string; yes: number; no: number }[];
};

/** Every group with its members, wishlist and votes; empty when the tables aren't there yet */
export async function adminGetAllGroups(): Promise<{ groups: AdminGroup[] }> {
  const authError = await requireAdmin();
  if (authError) return { groups: [] };
  const supabase = createAdminClient();
  const [g, m, p, v] = await Promise.all([
    supabase.from("match_groups").select("id, name, invite_code, owner_id, created_at").order("created_at", { ascending: false }),
    supabase.from("match_group_members").select("group_id, user_id, display_name, ace, joined_at, updated_at"),
    supabase.from("match_group_picks").select("group_id, slug, added_by, created_at"),
    supabase.from("match_group_votes").select("group_id, slug, user_id, vote"),
  ]);
  if (g.error || !g.data) return { groups: [] };
  const now = await acesOf(supabase, (m.data ?? []).map((x) => x.user_id as string));
  const groups = g.data.map((row) => {
    const members = (m.data ?? []).filter((x) => x.group_id === row.id);
    const seated = new Set(members.map((x) => x.user_id as string));
    const votes = (v.data ?? []).filter((x) => x.group_id === row.id && seated.has(x.user_id as string));
    return {
      id: row.id as string, name: row.name as string, code: row.invite_code as string,
      created_at: row.created_at as string, owner_id: row.owner_id as string,
      members: members
        .map((x) => ({
          user_id: x.user_id as string, name: x.display_name as string,
          joined_at: x.joined_at as string, updated_at: x.updated_at as string,
          ace_total: aceTotal(seatAce({ user_id: x.user_id as string, ace: (x.ace as number[]) ?? [] }, now)),
        }))
        .sort((a, b) => a.joined_at.localeCompare(b.joined_at)),
      picks: (p.data ?? []).filter((x) => x.group_id === row.id).map((x) => ({
        slug: x.slug as string, added_by: x.added_by as string, created_at: x.created_at as string,
        yes: votes.filter((y) => y.slug === x.slug && y.vote === 1).length,
        no: votes.filter((y) => y.slug === x.slug && y.vote === -1).length,
      })).sort((a, b) => b.yes - a.yes || a.no - b.no),
    };
  });
  return { groups };
}

/** A new invite link: the old one stops working, members keep their seats */
export async function adminResetGroupInvite(groupId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!UUID_RE.test(groupId)) return { error: "Group not found." };
  const { randomBytes } = await import("crypto");
  const code = randomBytes(6).toString("hex");
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("match_groups").update({ invite_code: code }).eq("id", groupId).select("id");
  if (error) return { error: notDone(error) };
  if (!data?.length) return { error: "Group not found." };
  revalidatePath("/admin");
  await logAdmin("Reset a group invite link", "");
  return { success: true, code };
}

/** Takes someone out of a group. If they owned it, the longest-standing member takes over;
 *  if they were the last, the group goes (the database does both) */
export async function adminRemoveGroupMember(groupId: string, userId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!UUID_RE.test(groupId) || !UUID_RE.test(userId)) return { error: "Member not found." };
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("match_group_members").delete().eq("group_id", groupId).eq("user_id", userId).select("user_id");
  if (error) return { error: notDone(error) };
  if (!data?.length) return { error: "Member not found." };
  revalidatePath("/admin");
  await logAdmin("Removed from a group", userId);
  return { success: true };
}

/** Deletes a group with its members, wishlist and votes */
export async function adminDeleteGroup(groupId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!UUID_RE.test(groupId)) return { error: "Group not found." };
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("match_groups").delete().eq("id", groupId).select("id");
  if (error) return { error: notDone(error) };
  if (!data?.length) return { error: "Group not found." };
  revalidatePath("/admin");
  await logAdmin("Deleted a group", "");
  return { success: true };
}
