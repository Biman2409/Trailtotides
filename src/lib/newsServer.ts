// News for members: saved for the News page, and emailed to whoever hasn't seen it there.
// One thing gets its own email; things that pile up share one, so a popular photo is one email and
// not twenty. Whatever is held back goes with the next one, or in the morning (api/cron/alerts).
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNewsEmail, type NewsEmail } from "@/lib/email";
import { MATE_EMAILS } from "@/lib/features";
import { newsLines, type NewsKind } from "@/lib/mates";
import { recipient, underDailyLimit } from "@/lib/mateEmails";
import { adventureCard, newsFor } from "@/lib/matesServer";
import { blockedBetween } from "@/lib/peopleServer";
import { rateLimitShared } from "@/lib/rateLimit";

const HOUR = 3600_000;
/** Someone with the site open sees it there within seconds, and a second like joins the first */
const GRACE = 25_000;
/** Someone's waiting for an answer, or it's worth knowing today */
const PROMPT: NewsKind[] = ["together_ask", "challenge_ask", "accepted", "group_trip"];

/** Tells someone something happened. Never stops the thing itself, and never crosses a block.
 *  `again`: the same thing can happen twice (another suggestion for the group), so it's news again. */
export async function notify(admin: SupabaseClient, n: { user: string; actor: string; kind: NewsKind; ref: string; slug?: string | null; again?: boolean }) {
  if (n.user === n.actor) return;
  try {
    if (await blockedBetween(admin, n.user, n.actor)) return;
    const { data, error } = await admin.from("notifications")
      .upsert({ user_id: n.user, actor_id: n.actor, kind: n.kind, ref: n.ref, slug: n.slug ?? null, ...(n.again ? { created_at: new Date().toISOString(), read_at: null, emailed_at: null } : {}) }, { onConflict: "user_id,actor_id,kind,ref", ignoreDuplicates: !n.again })
      .select("id");
    if (error) throw error;
    // Nothing came back: they were told before
    if (data.length) after(async () => { await new Promise((r) => setTimeout(r, GRACE)); await emailNews(admin, n.user); });
  } catch (e) { console.error("notification not saved:", e); }
}

/** Tells everyone else in a group */
export async function tellGroup(admin: SupabaseClient, group: string, n: { actor: string; kind: "group_join" | "group_pick" | "group_trip"; slug?: string }) {
  const { data, error } = await admin.from("match_group_members").select("user_id").eq("group_id", group);
  if (error) { console.error("group not told:", error.message); return; }
  await Promise.all(data.map((m) => notify(admin, { ...n, user: m.user_id, ref: group, again: n.kind !== "group_join" })));
}

/** Emails someone the news they haven't seen. `morning` is the daily round-up, which doesn't wait its turn. */
export async function emailNews(admin: SupabaseClient, userId: string, morning = false): Promise<boolean> {
  if (!MATE_EMAILS) return false;
  try {
    const { data: rows, error } = await admin.from("notifications").select("id, kind, ref, slug").eq("user_id", userId).is("read_at", null).is("emailed_at", null).limit(60);
    if (error) throw error;
    if (!rows.length) return false;
    const to = await recipient(admin, userId);
    if (!to) return false;
    // What the News page would show them, so blocks and private names are handled in one place
    const waiting = new Set(rows.map((r) => r.id as string));
    const items = (await newsFor(admin, userId)).filter((i) => waiting.has(i.id));
    if (!items.length) return false;
    const soon = items.some((i) => PROMPT.includes(i.kind));
    if (!morning && !(await rateLimitShared(`news-email:${soon ? "soon" : "any"}:${userId}`, 1, (soon ? 1 : 6) * HOUR)).allowed) return false;
    if (!(await underDailyLimit(userId))) return false;
    // Taken in one step, so two likes at once can't both send it
    const { data: taken, error: failed } = await admin.from("notifications").update({ emailed_at: new Date().toISOString() })
      .in("id", items.map((i) => i.id)).is("emailed_at", null).is("read_at", null).select("id");
    if (failed) throw failed;
    const mine = new Set(taken.map((r) => r.id as string));
    const news = items.filter((i) => mine.has(i.id)).sort((a, b) => Number(PROMPT.includes(b.kind)) - Number(PROMPT.includes(a.kind)));
    if (!news.length) return false;
    const lines = newsLines(news);
    const res = await sendNewsEmail(to.email, { hello: to.hello, lines, ...(lines.length === 1 ? { photo: await photoFor(admin, rows.find((r) => r.id === news[0].id)!) } : {}) });
    if ("error" in res) {
      console.error("news email:", res.error);
      await admin.from("notifications").update({ emailed_at: null }).in("id", [...mine]);
      return false;
    }
    return true;
  } catch (e) { console.error("news email:", e); return false; }
}

/** The picture at the top: their own photo or story when that's what it's about, else the adventure */
async function photoFor(admin: SupabaseClient, n: { kind: NewsKind; ref: string; slug: string | null }): Promise<NewsEmail["photo"]> {
  if (n.kind.startsWith("story_")) {
    const { data } = await admin.from("stories").select("title, hero_image").eq("slug", n.slug ?? "").maybeSingle();
    return data ? { url: data.hero_image, alt: data.title } : undefined;
  }
  const card = adventureCard(n.slug);
  if (n.kind.startsWith("photo_")) {
    const id = n.kind === "photo_like" ? n.ref : (await admin.from("community_comments").select("photo_id").eq("id", n.ref).maybeSingle()).data?.photo_id;
    const { data } = id ? await admin.from("adventure_photos").select("url").eq("id", id).maybeSingle() : { data: null };
    if (data?.url) return { url: data.url, alt: `Your photo${card ? ` of ${card.name}` : ""}` };
  }
  return card && { url: card.image, alt: card.name };
}

/** The morning round-up: whatever was held back since the last email */
export async function emailWaitingNews(admin: SupabaseClient): Promise<number> {
  if (!MATE_EMAILS) return 0;
  const { data, error } = await admin.from("notifications").select("user_id").is("read_at", null).is("emailed_at", null)
    .lt("created_at", new Date(Date.now() - 10 * 60_000).toISOString()).order("created_at").limit(5000);
  if (error) { console.error("waiting news:", error.message); return 0; }
  let sent = 0;
  // One at a time: the email service takes a couple a second
  for (const id of new Set(data.map((r) => r.user_id as string))) if (await emailNews(admin, id, true)) sent++;
  return sent;
}
