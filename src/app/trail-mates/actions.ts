"use server";

import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { SAY } from "@/lib/messages";
import { AXES } from "@/lib/fitness";
import { aceOf } from "@/lib/personPage";
import { isAdult } from "@/lib/people";
import { accountByUsername, mateRow, privacyOf } from "@/lib/peopleServer";
import { canSee, circleOf, isAdventure, adventureCard, notify } from "@/lib/matesServer";
import { MAX_COMPANY_NOTE, MAX_MESSAGE, monthChoices } from "@/lib/mates";
import { listFrom } from "@/lib/userLists";

// Problems come back as { error }: Next.js replaces the message of anything thrown here on the live site

type Admin = ReturnType<typeof createAdminClient>;
type Result = { error?: string };
const NOT_MATES = "You two aren't Trail Mates any more, so this chat is closed.";
const OPEN_FIRST = "Open your profile to Trail Mates or members in Settings first, so people can see who they're talking to.";
const name = z.string().trim().min(3).max(20);
const adventure = z.string().max(120).refine(isAdventure);

async function act<T extends Result>(fn: (user: User, admin: Admin) => Promise<T | Result>): Promise<T | Result> {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return { error: SAY.loggedOut };
  try { return await fn(user, createAdminClient()); }
  catch (e) { console.error("trail mates action:", e); return { error: SAY.oops }; }
}
const throwIf = (error: { message: string } | null) => { if (error) throw error; };

async function mateCalled(admin: Admin, me: string, username: string): Promise<string | null> {
  const account = await accountByUsername(admin, username);
  if (!account || account.id === me || (await mateRow(admin, me, account.id))?.status !== "accepted") return null;
  return account.id;
}

async function hasDone(admin: Admin, userId: string, slug: string): Promise<boolean> {
  const log = await listFrom<{ slug: string }>(await admin.storage.from("wishlists").download(`triplog-${userId}.json`));
  return !!log?.some((t) => t.slug === slug);
}

// ── Chat ───────────────────────────────────────────────────────────────────────

const messageSchema = z.object({ to: name, body: z.string().trim().max(MAX_MESSAGE).default(""), slug: adventure.optional() });

async function post(admin: Admin, me: string, to: string, message: { kind: "text" | "adventure" | "group"; body: string; ref?: string }): Promise<Result> {
  const { allowed } = await rateLimitShared(`mate-message:${me}`, 60, 5 * 60_000);
  if (!allowed) return { error: "That's a lot of messages. Give it a few minutes, then carry on." };
  const { error } = await admin.from("mate_messages").insert({ sender_id: me, recipient_id: to, kind: message.kind, body: message.body, ref: message.ref ?? null });
  // The database checks they're still mates at that very moment
  if (error) { if (/not_mates/.test(error.message)) return { error: NOT_MATES }; throw error; }
  return {};
}

export async function sendMessage(input: z.input<typeof messageSchema>): Promise<Result> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return { error: `Keep it under ${MAX_MESSAGE} characters.` };
  const { to, body, slug } = parsed.data;
  if (!body && !slug) return { error: "Write something first." };
  return act(async (user, admin) => {
    if (!isAdult(user)) return { error: OPEN_FIRST };
    const other = await mateCalled(admin, user.id, to);
    if (!other) return { error: NOT_MATES };
    return post(admin, user.id, other, slug ? { kind: "adventure", body, ref: slug } : { kind: "text", body });
  });
}

/** Take back something you sent. It goes for both of you. */
export async function unsend(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (user, admin) => {
    throwIf((await admin.from("mate_messages").delete().eq("id", id).eq("sender_id", user.id)).error);
    return {};
  });
}

/** Starts a Group Match for the two of you (with an adventure on its list) and sends the invite */
export async function planTogether(input: { to: string; slug?: string }): Promise<Result & { code?: string; needsAce?: boolean }> {
  const parsed = z.object({ to: name, slug: adventure.optional() }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const { to, slug } = parsed.data;
  return act<Result & { code?: string; needsAce?: boolean }>(async (user, admin) => {
    if (!isAdult(user)) return { error: OPEN_FIRST };
    const other = await mateCalled(admin, user.id, to);
    if (!other) return { error: NOT_MATES };
    const ace = aceOf(user.user_metadata);
    if (!ace) return { needsAce: true, error: "Take the Adventure Matchmaker first. A plan compares what you're both ready for." };
    const { allowed } = await rateLimitShared(`mate-plan:${user.id}`, 10, 24 * 3600_000);
    if (!allowed) return { error: "That's plenty of plans for one day. Pick one and start packing." };

    const supabase = await createClient();
    const first = String(user.user_metadata?.full_name || user.user_metadata?.username || "Me").split(/\s+/)[0].slice(0, 24);
    const { data: code, error } = await supabase.rpc("create_match_group", {
      p_name: (adventureCard(slug)?.name ?? "Our next adventure").slice(0, 40), p_display_name: first,
      p_ace: AXES.map((ax) => Math.min(5, Math.max(1, Math.round(ace[ax])))),
    });
    if (error || typeof code !== "string") throw error ?? new Error("no group code");
    if (slug) {
      const { data: g } = await admin.from("match_groups").select("id").eq("invite_code", code).maybeSingle();
      if (g) {
        // The plan still works without its first suggestion
        const { error: pick } = await admin.from("match_group_picks").insert({ group_id: g.id, slug, added_by: user.id });
        if (pick) console.error("plan pick:", pick.message);
        else await admin.from("match_group_votes").insert({ group_id: g.id, slug, user_id: user.id, vote: 1 });
      }
    }
    const sent = await post(admin, user.id, other, { kind: "group", body: "", ref: code });
    return sent.error ? sent : { code };
  });
}

// ── Done together ──────────────────────────────────────────────────────────────

export async function askTogether(input: { username: string; slug: string }): Promise<Result> {
  const parsed = z.object({ username: name, slug: adventure }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const { username, slug } = parsed.data;
  return act(async (user, admin) => {
    const other = await mateCalled(admin, user.id, username);
    if (!other) return { error: "You need to be Trail Mates for a shared stamp." };
    if (!(await hasDone(admin, user.id, slug)) || !(await hasDone(admin, other, slug))) return { error: "It needs to be in both your trip logs first." };
    const { data, error } = await admin.from("done_together").insert({ asker_id: user.id, other_id: other, slug }).select("id").single();
    // Already asked, by either of you. A "no" is never announced, so it reads the same.
    if (error?.code === "23505") return {};
    if (error) { if (/not_mates/.test(error.message)) return { error: "You need to be Trail Mates for a shared stamp." }; throw error; }
    await notify(admin, { user: other, actor: user.id, kind: "together_ask", ref: data.id, slug });
    return {};
  });
}

export async function answerTogether(id: string, yes: boolean): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (user, admin) => {
    const { data, error } = await admin.from("done_together").update(yes ? { status: "confirmed", confirmed_at: new Date().toISOString() } : { status: "declined" })
      .eq("id", id).eq("other_id", user.id).eq("status", "pending").select("asker_id, slug").maybeSingle();
    throwIf(error);
    if (!data) return { error: SAY.gone };
    if (yes) {
      const { error: moment } = await admin.from("trail_moments").insert({ user_id: data.asker_id, slug: data.slug, together_id: id });
      if (moment && moment.code !== "23505") console.error("together moment:", moment.message);
      await notify(admin, { user: data.asker_id, actor: user.id, kind: "together_yes", ref: id, slug: data.slug });
    }
    return {};
  });
}

/** Either of the two can take a shared stamp down */
export async function removeTogether(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (user, admin) => {
    throwIf((await admin.from("done_together").delete().eq("id", id).or(`asker_id.eq.${user.id},other_id.eq.${user.id}`)).error);
    return {};
  });
}

// ── Kudos ──────────────────────────────────────────────────────────────────────

export async function giveKudos(id: string, on: boolean): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (user, admin) => {
    const { allowed } = await rateLimitShared(`kudos:${user.id}`, 120, 10 * 60_000);
    if (!allowed) return { error: "Easy on the applause. Try again in a few minutes." };
    if (!on) { throwIf((await admin.from("kudos").delete().eq("moment_id", id).eq("user_id", user.id)).error); return {}; }
    const { data: m, error } = await admin.from("trail_moments").select("user_id, slug, done_together(asker_id, other_id)").eq("id", id).maybeSingle();
    throwIf(error);
    if (!m || !canSee(await circleOf(admin, user.id), m.user_id)) return { error: SAY.gone };
    const pair = m.done_together as unknown as { asker_id: string; other_id: string } | null;
    const owners = pair ? [pair.asker_id, pair.other_id] : [m.user_id as string];
    if (owners.includes(user.id)) return { error: "Nice one, but you can't give yourself kudos." };
    const { error: failed } = await admin.from("kudos").insert({ moment_id: id, user_id: user.id });
    if (failed && failed.code !== "23505") throw failed;
    await Promise.all(owners.map((o) => notify(admin, { user: o, actor: user.id, kind: "kudos", ref: id, slug: m.slug })));
    return {};
  });
}

// ── Ask me about it, and looking for company ───────────────────────────────────

/** Both show your name to other members, so your profile has to be open, which is also where 18+ is asked */
async function opened(admin: Admin, user: User): Promise<boolean> {
  return isAdult(user) && (await privacyOf(admin, user.id)).visibility !== "private";
}

export async function setAskMe(slug: string, on: boolean): Promise<Result> {
  if (!adventure.safeParse(slug).success) return { error: SAY.noAdventure };
  return act(async (user, admin) => {
    if (!on) { throwIf((await admin.from("ask_me").delete().eq("user_id", user.id).eq("slug", slug)).error); return {}; }
    if (!(await opened(admin, user))) return { error: OPEN_FIRST };
    if (!(await hasDone(admin, user.id, slug))) return { error: "Mark it as done first, so people know you've been there." };
    throwIf((await admin.from("ask_me").upsert({ user_id: user.id, slug }, { onConflict: "user_id,slug", ignoreDuplicates: true })).error);
    return {};
  });
}

export async function lookForCompany(input: { slug: string; month: string; note?: string }): Promise<Result> {
  const parsed = z.object({ slug: adventure, month: z.string().refine((m) => monthChoices().includes(m)), note: z.string().trim().max(MAX_COMPANY_NOTE).default("") }).safeParse(input);
  if (!parsed.success) return { error: `Pick a month, and keep your note under ${MAX_COMPANY_NOTE} characters.` };
  return act(async (user, admin) => {
    if (!(await opened(admin, user))) return { error: OPEN_FIRST };
    const { allowed } = await rateLimitShared(`company:${user.id}`, 10, 24 * 3600_000);
    if (!allowed) return { error: "That's a lot of plans for one day. Try again tomorrow." };
    throwIf((await admin.from("company_posts").upsert({ user_id: user.id, ...parsed.data, created_at: new Date().toISOString() }, { onConflict: "user_id,slug" })).error);
    return {};
  });
}

export async function stopLooking(slug: string): Promise<Result> {
  return act(async (user, admin) => {
    throwIf((await admin.from("company_posts").delete().eq("user_id", user.id).eq("slug", String(slug))).error);
    return {};
  });
}

/** Marks your news as read, once you've seen it */
export async function seenNews(): Promise<Result> {
  return act(async (user, admin) => {
    throwIf((await admin.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null)).error);
    return {};
  });
}
