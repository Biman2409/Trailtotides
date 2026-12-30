"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/authz";
import { logAdmin } from "@/lib/adminLog";
import { loadUserBadges } from "@/lib/userAchievements";
import { listFrom } from "@/lib/userLists";
import { getTier } from "@/lib/xp";
import type { ReportKind, ReportReason, Visibility } from "@/lib/people";
import { adminDeleteComment, adminDeletePhoto, adminDeleteReview } from "./actions";

const NOT_DONE = "That didn't go through. Reload the page to see where things stand, then try again.";
const isId = (id: string) => z.uuid().safeParse(id).success;

export interface AdminReport {
  id: string; reporter_id: string | null; reported_id: string; kind: ReportKind; target_id: string | null;
  snapshot: string; reason: ReportReason; details: string; status: "open" | "actioned" | "dismissed"; created_at: string; resolved_at: string | null;
}
export interface AdminMembers {
  reports: AdminReport[];
  visibility: Record<string, Visibility>;
  /** Accepted friendships and requests waiting. Who, and when: never the note that came with it. */
  mates: { a: string; b: string; status: "pending" | "accepted"; at: string }[];
  /** People looking for company on an adventure */
  company: { id: string; user_id: string; slug: string; month: string; note: string; created_at: string }[];
  /** How much is being used. Chats are only counted here: their words reach admins through a report. */
  social: { messages: number; chatters: number; kudos: number; together: number; askMe: number; groupMessages: number; trips: number; challenges: number; links: number };
  /** How many people have blocked each account */
  blockedBy: Record<string, number>;
  /** Likes on each photo or review */
  likes: Record<string, number>;
  log: { id: string; admin_id: string | null; action: string; detail: string; created_at: string }[];
  storyComments: { path: string; slug: string; name: string; body: string; createdAt: string; userId: string | null }[];
}

const tally = (ids: string[]) => ids.reduce<Record<string, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {});

/** The newest comments on stories, which live as one file each */
async function storyComments(admin: ReturnType<typeof createAdminClient>): Promise<AdminMembers["storyComments"]> {
  const box = admin.storage.from("story-comments");
  const { data: folders } = await box.list("", { limit: 200 });
  const paths = (await Promise.all((folders ?? []).filter((f) => !f.name.endsWith(".json")).map(async (f) => {
    const { data: files } = await box.list(f.name, { limit: 100, sortBy: { column: "name", order: "desc" } });
    return (files ?? []).filter((x) => x.name.endsWith(".json")).map((x) => ({ slug: f.name, path: `${f.name}/${x.name}`, name: x.name }));
  }))).flat().sort((a, b) => b.name.localeCompare(a.name)).slice(0, 100);
  const read = await Promise.all(paths.map(async (p) => {
    const { data } = await box.download(p.path);
    try {
      const c = JSON.parse((await data?.text()) ?? "") as { name?: string; body?: string; createdAt?: string; userId?: string };
      return c.body ? [{ path: p.path, slug: p.slug, name: c.name ?? "Traveller", body: c.body, createdAt: c.createdAt ?? "", userId: c.userId ?? null }] : [];
    } catch { return []; }
  }));
  return read.flat();
}

export async function adminGetMembers(): Promise<AdminMembers> {
  const empty: AdminMembers = { reports: [], visibility: {}, mates: [], blockedBy: {}, likes: {}, log: [], storyComments: [], company: [], social: { messages: 0, chatters: 0, kudos: 0, together: 0, askMe: 0, groupMessages: 0, trips: 0, challenges: 0, links: 0 } };
  if (await requireAdmin()) return empty;
  const admin = createAdminClient();
  const count = (table: string) => admin.from(table).select("*", { count: "exact", head: true });
  const [reports, privacy, mates, blocks, likes, log, comments, company, senders, messages, kudos, together, askMe, groupMessages, trips, challenges, links] = await Promise.all([
    admin.from("member_reports").select("*").order("created_at", { ascending: false }).limit(500),
    admin.from("member_privacy").select("user_id, visibility"),
    admin.from("trail_mates").select("requester_id, addressee_id, status, created_at, responded_at").in("status", ["pending", "accepted"]).order("created_at", { ascending: false }).limit(5000),
    admin.from("member_blocks").select("blocked_id").limit(5000),
    admin.from("community_likes").select("photo_id, review_id, story_id").limit(20000),
    admin.from("admin_log").select("*").order("created_at", { ascending: false }).limit(100),
    storyComments(admin).catch(() => []),
    admin.from("company_posts").select("*").order("created_at", { ascending: false }).limit(500),
    admin.from("mate_messages").select("sender_id").order("created_at", { ascending: false }).limit(5000),
    count("mate_messages"), count("kudos"), count("done_together").eq("status", "confirmed"), count("ask_me"),
    count("group_messages"), count("match_groups").not("trip_slug", "is", null), count("mate_challenges"), admin.from("mate_links").select("user_id", { count: "exact", head: true }),
  ]);
  for (const r of [reports, privacy, mates, blocks, likes, log, company, senders, messages, kudos, together, askMe, groupMessages, trips, challenges, links]) if (r.error) console.error("admin members:", r.error.message);
  return {
    reports: (reports.data ?? []) as AdminReport[],
    visibility: Object.fromEntries((privacy.data ?? []).map((p) => [p.user_id, p.visibility])),
    mates: (mates.data ?? []).map((m) => ({ a: m.requester_id, b: m.addressee_id, status: m.status, at: m.responded_at ?? m.created_at })),
    blockedBy: tally((blocks.data ?? []).map((b) => b.blocked_id)),
    likes: tally((likes.data ?? []).map((l) => l.photo_id ?? l.review_id ?? l.story_id)),
    log: log.data ?? [],
    storyComments: comments,
    company: company.data ?? [],
    social: { messages: messages.count ?? 0, chatters: new Set((senders.data ?? []).map((s) => s.sender_id)).size, kudos: kudos.count ?? 0, together: together.count ?? 0, askMe: askMe.count ?? 0, groupMessages: groupMessages.count ?? 0, trips: trips.count ?? 0, challenges: challenges.count ?? 0, links: links.count ?? 0 },
  };
}

async function closeReport(id: string, status: "actioned" | "dismissed") {
  const { data, error } = await createAdminClient().from("member_reports").update({ status, resolved_at: new Date().toISOString() }).eq("id", id).select("reported_id").maybeSingle();
  if (error) { console.error("report not closed:", error.message); return { error: NOT_DONE }; }
  if (!data) return { error: "That report is no longer there." };
  await logAdmin(status === "actioned" ? "Resolved a report about" : "Dismissed a report about", data.reported_id);
  revalidatePath("/admin");
  return { success: true };
}

export async function adminCloseReport(id: string, status: "actioned" | "dismissed") {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!isId(id) || !["actioned", "dismissed"].includes(status)) return { error: NOT_DONE };
  return closeReport(id, status);
}

/** Takes down the reported photo, review or comment, and closes the report */
export async function adminRemoveReported(id: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!isId(id)) return { error: NOT_DONE };
  const { data: r } = await createAdminClient().from("member_reports").select("kind, target_id").eq("id", id).maybeSingle();
  const remove = { photo: adminDeletePhoto, review: adminDeleteReview, comment: adminDeleteComment, message: deleteMessage, group_message: deleteGroupMessage, company: adminDeleteCompany }[r?.kind as "photo"];
  if (!remove || !r?.target_id) return { error: "There's nothing to remove for this report." };
  const res = await remove(r.target_id);
  if ("error" in res) return res;
  return closeReport(id, "actioned");
}

async function deleteMessage(id: string) {
  const { error } = await createAdminClient().from("mate_messages").delete().eq("id", id);
  if (error) { console.error("message not removed:", error.message); return { error: NOT_DONE }; }
  await logAdmin("Deleted a reported message");
  return { success: true };
}

async function deleteGroupMessage(id: string) {
  const { error } = await createAdminClient().from("group_messages").delete().eq("id", id);
  if (error) { console.error("group message not removed:", error.message); return { error: NOT_DONE }; }
  await logAdmin("Deleted a reported group message");
  return { success: true };
}

export async function adminDeleteCompany(id: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!isId(id)) return { error: NOT_DONE };
  const { data, error } = await createAdminClient().from("company_posts").delete().eq("id", id).select("slug");
  if (error) { console.error("company post not removed:", error.message); return { error: NOT_DONE }; }
  await logAdmin("Deleted a looking for company post on", data.map((d) => d.slug).join(", "));
  return { success: true };
}

export async function adminMakePrivate(userId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!isId(userId)) return { error: NOT_DONE };
  const { error } = await createAdminClient().from("member_privacy").upsert({ user_id: userId, visibility: "private", updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) { console.error("make private:", error.message); return { error: NOT_DONE }; }
  await logAdmin("Made private the profile of", userId);
  return { success: true };
}

export async function adminDeleteStoryComment(path: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!/^[a-z0-9-]{1,100}\/[A-Za-z0-9-]{1,80}\.json$/.test(path)) return { error: NOT_DONE };
  const { error } = await createAdminClient().storage.from("story-comments").remove([path]);
  if (error) { console.error("story comment not removed:", error.message); return { error: NOT_DONE }; }
  await logAdmin("Deleted a comment on the story", path.split("/")[0]);
  return { success: true };
}

export interface MemberDetails { trips: number; wishlist: number; savedSearches: number; quotes: number | null; xp: number; level: string; badges: string[] }

/** What one member has done on the site, looked up when an admin opens their row */
export async function adminMemberDetails(userId: string): Promise<{ details?: MemberDetails; error?: string }> {
  const authError = await requireAdmin();
  if (authError) return authError;
  if (!isId(userId)) return { error: NOT_DONE };
  const admin = createAdminClient(), box = admin.storage.from("wishlists");
  try {
    const { data: { user } } = await admin.auth.admin.getUserById(userId);
    if (!user) return { error: "That account is gone." };
    const [badges, trips, wishes, searches, quotes] = await Promise.all([
      loadUserBadges(admin, user),
      box.download(`triplog-${userId}.json`).then((r) => listFrom<{ slug: string }>(r)),
      box.download(`${userId}.json`).then((r) => listFrom<string>(r)),
      admin.from("saved_searches").select("*", { count: "exact", head: true }).eq("user_id", userId),
      admin.from("quote_requests").select("*", { count: "exact", head: true }).eq("user_id", userId),
    ]);
    return { details: { trips: trips?.length ?? 0, wishlist: wishes?.length ?? 0, savedSearches: searches.count ?? 0, quotes: quotes.error ? null : quotes.count ?? 0, xp: badges.totalXP, level: getTier(badges.totalXP).name, badges: badges.earned.map((b) => b.name) } };
  } catch (e) {
    console.error("member details:", e);
    return { error: "We couldn't load their activity. Close this row and open it again." };
  }
}
