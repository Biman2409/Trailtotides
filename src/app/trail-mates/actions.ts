"use server";

import { z } from "zod";
import { after } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { SAY } from "@/lib/messages";
import { AXES, MAX_GROUP } from "@/lib/fitness";
import { INVITE_CODE_RE } from "@/lib/matchGroups";
import { aceOf } from "@/lib/personPage";
import { isAdult } from "@/lib/people";
import { accountByUsername, mateRow, privacyOf } from "@/lib/peopleServer";
import { campfire, chatWith, isAdventure, adventureCard, momentFor } from "@/lib/matesServer";
import { notify } from "@/lib/newsServer";
import { MAX_COMPANY_NOTE, MAX_MESSAGE, monthChoices, type CampfirePage, type ChatMessage } from "@/lib/mates";
import { emailMate } from "@/lib/mateEmails";
import { listFrom } from "@/lib/userLists";

// Problems come back as { error }: Next.js replaces the message of anything thrown here on the live site

type Admin = ReturnType<typeof createAdminClient>;
type Result = { error?: string };
const NOT_MATES = "You two aren't Trail Mates any more, so this chat is closed.";
const OPEN_FIRST = "Keep your profile open and confirm you're 18 or over in Settings first, so people can see who they're talking to.";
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

async function post(admin: Admin, me: string, to: string, message: { kind: "text" | "adventure" | "group"; body: string; ref?: string }, group?: string): Promise<Result> {
  const { allowed } = await rateLimitShared(`mate-message:${me}`, 60, 5 * 60_000);
  if (!allowed) return { error: "That's a lot of messages. Give it a few minutes, then carry on." };
  const { data, error } = await admin.from("mate_messages").insert({ sender_id: me, recipient_id: to, kind: message.kind, body: message.body, ref: message.ref ?? null }).select("id").maybeSingle();
  // The database checks they're still mates at that very moment
  if (error) { if (/not_mates/.test(error.message)) return { error: NOT_MATES }; throw error; }
  after(() => emailMate(admin, { to, from: me, ...(message.kind === "group" ? { kind: "invite", group: { name: group ?? "a group", code: message.ref! } } : { kind: "message" }), message: data?.id }));
  return {};
}

/** The messages before the oldest one on screen */
export async function olderMessages(input: { with: string; before: string }): Promise<Result & { messages?: ChatMessage[]; more?: boolean }> {
  const parsed = z.object({ with: name, before: z.iso.datetime({ offset: true }) }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  return act<Result & { messages?: ChatMessage[]; more?: boolean }>(async (user, admin) => {
    const thread = await chatWith(admin, user.id, parsed.data.with, parsed.data.before);
    return thread ? { messages: thread.messages, more: thread.more } : { messages: [], more: false };
  });
}

/** Further back at the Campfire */
export async function moreCampfire(before: string): Promise<Result & Partial<CampfirePage>> {
  if (!z.iso.datetime({ offset: true }).safeParse(before).success) return { error: SAY.stale };
  return act<Result & Partial<CampfirePage>>((user, admin) => campfire(admin, user.id, before));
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

type Started = Result & { code?: string; needsAce?: boolean; missed?: number };
const guests = z.array(name).max(MAX_GROUP - 1);

/** Starts a Group Match for the two of you, from a chat */
export async function planTogether(input: { to: string; slug?: string }): Promise<Started> {
  const res: Started = await startGroup({ to: [input.to], slug: input.slug });
  return res.missed ? { code: res.code, error: "The group is ready, but the invite didn't go. You'll find the group under Groups." } : res;
}

/** Starts a Group Match (with an adventure on its list, if one's picked) and sends the invites */
export async function startGroup(input: { to: string[]; slug?: string; title?: string }): Promise<Started> {
  const parsed = z.object({ to: guests, slug: adventure.optional(), title: z.string().transform((s) => s.replace(/\s+/g, " ").trim().slice(0, 40)).optional() }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const { to, slug, title } = parsed.data;
  return act<Started>(async (user, admin) => {
    if (to.length && !isAdult(user)) return { error: OPEN_FIRST };
    const others = await Promise.all(to.map((t) => mateCalled(admin, user.id, t)));
    if (others.some((o) => !o)) return { error: to.length === 1 ? NOT_MATES : "One of them isn't your Trail Mate any more. Refresh the page and pick again." };
    const ace = aceOf(user.user_metadata);
    if (!ace) return { needsAce: true, error: "Take the Adventure Matchmaker first. A plan compares what you're both ready for." };
    const { allowed } = await rateLimitShared(`mate-plan:${user.id}`, 10, 24 * 3600_000);
    if (!allowed) return { error: "That's plenty of plans for one day. Pick one and start packing." };

    const supabase = await createClient();
    const first = String(user.user_metadata?.full_name || user.user_metadata?.username || "Me").split(/\s+/)[0].slice(0, 24);
    const { data: code, error } = await supabase.rpc("create_match_group", {
      p_name: (title || adventureCard(slug)?.name || "Our next adventure").slice(0, 40), p_display_name: first,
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
    return { code, missed: await sendInvites(admin, user.id, others as string[], code, title || adventureCard(slug)?.name || "Our next adventure") };
  });
}

/** Sends a group's invite to each of them as a chat message. Returns how many didn't go. */
async function sendInvites(admin: Admin, me: string, to: string[], code: string, group: string): Promise<number> {
  const sent = await Promise.all(to.map((id) => post(admin, me, id, { kind: "group", body: "", ref: code }, group).catch((e) => { console.error("group invite:", e); return { error: SAY.oops }; })));
  return sent.filter((r) => r.error).length;
}

/** Asks more mates into a group you're in */
export async function inviteMates(input: { code: string; to: string[] }): Promise<Result & { missed?: number }> {
  const parsed = z.object({ code: z.string().regex(INVITE_CODE_RE), to: guests.min(1) }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const { code, to } = parsed.data;
  return act<Result & { missed?: number }>(async (user, admin) => {
    if (!isAdult(user)) return { error: OPEN_FIRST };
    const { data: g, error } = await admin.from("match_groups").select("id, name").eq("invite_code", code).maybeSingle();
    throwIf(error);
    const { data: seats, error: failed } = g ? await admin.from("match_group_members").select("user_id").eq("group_id", g.id) : { data: [], error: null };
    throwIf(failed);
    const inside = (seats ?? []).map((s) => s.user_id as string);
    if (!inside.includes(user.id)) return { error: "We can't find that group. The link may have been reset, so refresh the page." };
    if (inside.length >= MAX_GROUP) return { error: `The group is full (${MAX_GROUP} people).` };
    const others = await Promise.all(to.map((t) => mateCalled(admin, user.id, t)));
    if (others.some((o) => !o)) return { error: "One of them isn't your Trail Mate any more. Refresh the page and pick again." };
    const { data: asked, error: unread } = await admin.from("mate_messages").select("recipient_id").eq("sender_id", user.id).eq("kind", "group").eq("ref", code).limit(200);
    throwIf(unread);
    // Asking twice would only fill up their chat
    const fresh = [...new Set(others as string[])].filter((o) => !inside.includes(o) && !asked!.some((a) => a.recipient_id === o));
    return { missed: await sendInvites(admin, user.id, fresh, code, g!.name) };
  });
}

/** Turns down a group invite. It leaves your list, and whoever asked isn't told. */
export async function declineInvite(code: string): Promise<Result> {
  if (!INVITE_CODE_RE.test(code)) return { error: SAY.stale };
  return act(async (user, admin) => {
    throwIf((await admin.from("mate_messages").update({ declined: true, read_at: new Date().toISOString() }).eq("recipient_id", user.id).eq("kind", "group").eq("ref", code)).error);
    return {};
  });
}

/** Marks group invites as read, once you've seen them on the Groups page */
export async function seenInvites(): Promise<Result> {
  return act(async (user, admin) => {
    throwIf((await admin.from("mate_messages").update({ read_at: new Date().toISOString() }).eq("recipient_id", user.id).eq("kind", "group").is("read_at", null)).error);
    return {};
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
    if (!(await hasDone(admin, user.id, slug)) || !(await privacyOf(admin, other)).shown.includes("passport") || !(await hasDone(admin, other, slug))) return { error: "It needs to be in both your trip logs first." };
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
    // Trips are only shown to mates, so only mates can cheer them
    const m = await momentFor(admin, user.id, id);
    if (!m) return { error: SAY.gone };
    const { owners } = m;
    if (owners.includes(user.id)) return { error: "Nice one, but you can't give yourself kudos." };
    const { error: failed } = await admin.from("kudos").insert({ moment_id: id, user_id: user.id });
    if (failed && failed.code !== "23505") throw failed;
    await Promise.all(owners.map((o) => notify(admin, { user: o, actor: user.id, kind: "kudos", ref: id, slug: m.slug })));
    return {};
  });
}

// ── Ask me about it, and looking for company ───────────────────────────────────

/** Both show your name to other members, so your profile has to be open and you have to be 18 or over */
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
