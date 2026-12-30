"use server";

import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { sendReportAlert } from "@/lib/email";
import { emailMate } from "@/lib/mateEmails";
import { SAY } from "@/lib/messages";
import type { User } from "@supabase/supabase-js";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { isSection, type Section, ADULTS_ONLY, askOutcome, MAX_NOTE, MAX_REPORT, REPORT_REASONS, type Visibility } from "@/lib/people";
import { findPeople, partWays } from "@/lib/matesServer";
import { notify } from "@/lib/newsServer";
import type { Found } from "@/lib/mates";
import { accountByUsername, blockedBetween, confirmAdult as adult, mateRow, personFor, privacyOf } from "@/lib/peopleServer";

// Problems come back as { error }: Next.js replaces the message of anything thrown here on the live site

type Result = { error?: string; needsProfile?: boolean; /** Their passport's public link was on, and this turned it off */ linkOff?: boolean };
const NOT_THERE = "We can't find that person. They may have changed their name or closed their profile.";
const username = z.string().trim().min(3).max(20);

async function me() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return user;
}

/** Runs an action for the signed-in person; anything unexpected is logged and said plainly */
async function act(fn: (id: string, admin: ReturnType<typeof createAdminClient>, user: User) => Promise<Result>): Promise<Result> {
  const user = await me();
  if (!user) return { error: SAY.loggedOut };
  try {
    return await fn(user.id, createAdminClient(), user);
  } catch (e) {
    console.error("people action:", e);
    return { error: SAY.oops };
  }
}

const throwIf = (error: { message: string } | null) => { if (error) throw error; };

// ── Your own profile ───────────────────────────────────────────────────────────

const privacySchema = z.object({ visibility: z.enum(["private", "mates", "public"]).optional(), passportLink: z.literal(false).optional(), mateEmails: z.boolean().optional(), adult: z.boolean().optional() });

export async function savePrivacy(input: { visibility?: Visibility; passportLink?: false; mateEmails?: boolean; adult?: boolean }): Promise<Result> {
  const parsed = privacySchema.safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  return act(async (id, admin, user) => {
    const { visibility, passportLink, mateEmails } = parsed.data;
    if (visibility && visibility !== "private") {
      const { data } = await admin.from("profiles").select("username").eq("id", id).maybeSingle();
      if (!data?.username) return { error: "Pick a username first. It's the address of your profile." };
    }
    if (parsed.data.adult) await adult(admin, user, true);
    // Private means private: the passport's own link goes off with it
    const linkOff = (visibility === "private" || passportLink === false) && await closePassportLink(admin, user);
    const { error } = await admin.from("member_privacy").upsert({
      user_id: id, updated_at: new Date().toISOString(),
      ...(visibility ? { visibility } : {}), ...(mateEmails !== undefined ? { mate_emails: mateEmails } : {}),
    }, { onConflict: "user_id" });
    throwIf(error);
    return { linkOff };
  });
}

/** Turns off the link that shows someone's passport to anyone. True if it was on. */
async function closePassportLink(admin: ReturnType<typeof createAdminClient>, user: User): Promise<boolean> {
  if (user.user_metadata?.passport_public !== true) return false;
  throwIf((await admin.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, passport_public: false } })).error);
  return true;
}

/** Show or hide one section of your profile */
export async function showSection(section: Section, on: boolean): Promise<Result> {
  if (!isSection(section) || typeof on !== "boolean") return { error: SAY.stale };
  return act(async (id, admin, user) => {
    const { data, error } = await admin.from("member_privacy").select("hidden").eq("user_id", id).maybeSingle();
    throwIf(error);
    const linkOff = section === "passport" && !on && await closePassportLink(admin, user);
    const rest = ((data?.hidden ?? []) as string[]).filter((s) => s !== section);
    throwIf((await admin.from("member_privacy").upsert({
      user_id: id, updated_at: new Date().toISOString(),
      ...(section === "wishlist" ? { show_wishlist: on } : { hidden: on ? rest : [...rest, section] }),
    }, { onConflict: "user_id" })).error);
    return { linkOff };
  });
}

// ── Trail Mates ────────────────────────────────────────────────────────────────

/** Ask someone to be a Trail Mate. `openProfile` is the asker agreeing to show mates their own profile. */
export async function askToBeMates(input: { username: string; note?: string; openProfile?: boolean; adult?: boolean }): Promise<Result> {
  const parsed = z.object({ username, note: z.string().trim().max(MAX_NOTE).default(""), openProfile: z.boolean().optional(), adult: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) return { error: `Keep your note under ${MAX_NOTE} characters.` };
  return act(async (id, admin, user) => {
    const { note, openProfile } = parsed.data;
    const person = await personFor(admin, id, parsed.data.username);
    if (!person) return { error: NOT_THERE };
    if (person.relation === "self") return { error: "That's you. You two already get along." };
    if (!(await adult(admin, user, parsed.data.adult))) return { error: ADULTS_ONLY };
    if ((await privacyOf(admin, id)).visibility === "private") {
      if (!openProfile) return { needsProfile: true, error: "Your profile is private. Open it to Trail Mates first, so it goes both ways." };
      const { error } = await admin.from("member_privacy").upsert({ user_id: id, visibility: "mates", updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      throwIf(error);
    }
    const { allowed } = await rateLimitShared(`mate-request:${id}`, 15, 24 * 3600_000);
    if (!allowed) return { error: "That's plenty of new people for one day. Pick this up again tomorrow." };

    const row = person.mate, now = new Date().toISOString();
    const outcome = askOutcome(row, id);
    if (outcome === "new") {
      const { error } = await admin.from("trail_mates").insert({ requester_id: id, addressee_id: person.user.id, note });
      // They asked you, or blocked you, in the same moment
      if (error) return { error: error.code === "23505" ? "They just asked you too. Refresh the page to answer." : /blocked/.test(error.message) ? NOT_THERE : SAY.oops };
    } else if (outcome === "accept") {
      throwIf((await admin.from("trail_mates").update({ status: "accepted", responded_at: now }).eq("id", row!.id).eq("status", "pending")).error);
      await notify(admin, { user: person.user.id, actor: id, kind: "accepted", ref: row!.id });
    } else if (outcome === "restart") {
      throwIf((await admin.from("trail_mates").update({ requester_id: id, addressee_id: person.user.id, status: "pending", withdrawn: false, note, created_at: now, responded_at: null }).eq("id", row!.id).neq("status", "accepted")).error);
    } else if (outcome === "quiet") {
      throwIf((await admin.from("trail_mates").update({ withdrawn: false }).eq("id", row!.id).eq("requester_id", id)).error);
    }
    if (outcome === "new" || outcome === "restart") after(() => emailMate(admin, { to: person.user.id, from: id, kind: "request" }));
    revalidatePath("/trail-mates");
    return {};
  });
}

/** Members whose name or username has this in it, among open profiles */
export async function searchPeople(text: string): Promise<Result & { people?: Found[] }> {
  const parsed = z.string().trim().min(3).max(40).safeParse(text);
  if (!parsed.success) return { error: "Type at least three letters of their name." };
  let people: Found[] = [];
  const res = await act(async (id, admin) => {
    const { allowed } = await rateLimitShared(`find-people:${id}`, 40, 10 * 60_000);
    if (!allowed) return { error: "That's a lot of searching. Give it a few minutes." };
    people = await findPeople(admin, id, parsed.data);
    return {};
  });
  return res.error ? res : { people };
}

/** `over18`: they've just said so. Saying yes opens a chat, so it's asked here as well as when sending a request. */
export async function answerRequest(requestId: string, accept: boolean, over18?: boolean): Promise<Result> {
  if (!z.uuid().safeParse(requestId).success) return { error: SAY.stale };
  return act(async (id, admin, user) => {
    if (accept && !(await adult(admin, user, over18 === true))) return { error: ADULTS_ONLY };
    const { data, error } = await admin.from("trail_mates")
      .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
      .eq("id", requestId).eq("addressee_id", id).eq("status", "pending").select("id, requester_id");
    throwIf(error);
    if (!data?.length) return { error: "That request has been taken back." };
    if (accept) await notify(admin, { user: data[0].requester_id, actor: id, kind: "accepted", ref: data[0].id });
    revalidatePath("/trail-mates");
    return {};
  });
}

/** Stop being mates, or take back a request you sent */
export async function endMates(mateId: string): Promise<Result> {
  if (!z.uuid().safeParse(mateId).success) return { error: SAY.stale };
  return act(async (id, admin) => {
    const { data: row, error } = await admin.from("trail_mates").select("*").eq("id", mateId).maybeSingle();
    throwIf(error);
    if (!row || (row.requester_id !== id && row.addressee_id !== id)) return {};
    if (row.status === "accepted") throwIf((await admin.from("trail_mates").delete().eq("id", mateId)).error);
    // One they already declined only leaves your list: deleting it would let it be sent again
    else if (row.requester_id === id && row.status === "declined") throwIf((await admin.from("trail_mates").update({ withdrawn: true }).eq("id", mateId)).error);
    else if (row.requester_id === id) throwIf((await admin.from("trail_mates").delete().eq("id", mateId).eq("status", "pending")).error);
    revalidatePath("/trail-mates");
    return {};
  });
}

// ── Block and report ───────────────────────────────────────────────────────────

async function block(admin: ReturnType<typeof createAdminClient>, id: string, other: string) {
  const { error } = await admin.from("member_blocks").upsert({ blocker_id: id, blocked_id: other }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true });
  throwIf(error);
  // The database ends the friendship when a block is added; this covers a block that was already there
  const row = await mateRow(admin, id, other);
  if (row) throwIf((await admin.from("trail_mates").delete().eq("id", row.id)).error);
  // Groups and challenges show people to each other, so nobody stays in one with someone they've blocked
  await partWays(admin, id, other);
  // Nothing of theirs should keep a dot on the menu, and shared stamps come down for both
  const now = new Date().toISOString();
  for (const { error: e } of await Promise.all([
    admin.from("mate_messages").update({ read_at: now }).eq("recipient_id", id).eq("sender_id", other).is("read_at", null),
    admin.from("notifications").delete().in("user_id", [id, other]).in("actor_id", [id, other]),
    admin.from("done_together").delete().in("asker_id", [id, other]).in("other_id", [id, other]),
  ])) if (e) console.error("clearing up after a block:", e.message);
}

export async function setBlocked(name: string, on: boolean): Promise<Result> {
  if (!username.safeParse(name).success) return { error: SAY.stale };
  return act(async (id, admin) => {
    const account = await accountByUsername(admin, name);
    if (!account || account.id === id) return { error: NOT_THERE };
    if (on) await block(admin, id, account.id);
    else throwIf((await admin.from("member_blocks").delete().eq("blocker_id", id).eq("blocked_id", account.id)).error);
    revalidatePath("/trail-mates");
    return {};
  });
}

const reportSchema = z.object({
  kind: z.enum(["profile", "request", "photo", "review", "comment", "message", "company", "group_message"]),
  /** A username for a profile, otherwise the id of the post or request */
  target: z.string().trim().min(3).max(40),
  reason: z.enum(REPORT_REASONS.map((r) => r.key) as [string, ...string[]]),
  details: z.string().trim().max(MAX_REPORT).default(""),
  alsoBlock: z.boolean().default(false),
});

const WHAT = { profile: "a profile", request: "a Trail Mates request", photo: "a photo", review: "a review", comment: "a comment", message: "a chat message", company: "a looking for company post", group_message: "a message in a group" };

export async function sendReport(input: z.input<typeof reportSchema>): Promise<Result> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { error: `Pick a reason, and keep the details under ${MAX_REPORT} characters.` };
  const { kind, target, reason, details, alsoBlock } = parsed.data;
  if (kind !== "profile" && !z.uuid().safeParse(target).success) return { error: SAY.stale };
  return act(async (id, admin) => {
    let owner: string | undefined, snapshot = "";
    if (kind === "profile") {
      const person = await personFor(admin, id, target);
      owner = person?.user.id;
      snapshot = person ? `${person.name} (@${person.username})` : "";
    } else if (kind === "request") {
      const { data } = await admin.from("trail_mates").select("requester_id, note").eq("id", target).eq("addressee_id", id).maybeSingle();
      owner = data?.requester_id; snapshot = data?.note ?? "";
    } else if (kind === "message") {
      // Only something sent to you
      const { data } = await admin.from("mate_messages").select("sender_id, body, kind, ref").eq("id", target).eq("recipient_id", id).maybeSingle();
      owner = data?.sender_id; snapshot = data ? data.body || `(${data.kind === "group" ? "a group invite" : `shared ${data.ref}`})` : "";
    } else if (kind === "group_message") {
      // Only in a group you're in
      const { data } = await admin.from("group_messages").select("sender_id, body, group_id").eq("id", target).maybeSingle();
      const { data: seat } = data ? await admin.from("match_group_members").select("user_id").eq("group_id", data.group_id).eq("user_id", id).maybeSingle() : { data: null };
      if (data && seat) { owner = data.sender_id; snapshot = data.body; }
    } else if (kind === "company") {
      const { data } = await admin.from("company_posts").select("user_id, note, slug").eq("id", target).maybeSingle();
      owner = data?.user_id; snapshot = data ? `Looking for company on ${data.slug}. ${data.note}`.trim() : "";
    } else if (kind === "photo") {
      const { data } = await admin.from("adventure_photos").select("user_id, caption, url").eq("id", target).maybeSingle();
      owner = data?.user_id; snapshot = data ? `${data.caption}\n${data.url}`.trim() : "";
    } else {
      const { data } = await admin.from(kind === "review" ? "reviews" : "community_comments").select("user_id, body").eq("id", target).maybeSingle();
      owner = data?.user_id; snapshot = data?.body ?? "";
    }
    if (!owner) return { error: SAY.gone };
    if (owner === id) return { error: "That one's yours. You can delete it instead." };

    const { allowed } = await rateLimitShared(`report:${id}`, 10, 3600_000);
    if (!allowed) return { error: "We have your reports and we're on them. Give it an hour before sending more." };
    const { error } = await admin.from("member_reports").insert({
      reporter_id: id, reported_id: owner, kind, target_id: kind === "profile" ? null : target, snapshot: snapshot.slice(0, 2000), reason, details,
    });
    // Already reported and still open: they're heard either way
    if (error && error.code !== "23505") throw error;
    if (!error) after(async () => {
      const res = await sendReportAlert({ what: WHAT[kind], reason: REPORT_REASONS.find((r) => r.key === reason)!.label, urgent: reason === "safety" });
      if ("error" in res) console.error("report alert:", res.error);
    });
    if (alsoBlock && !(await blockedBetween(admin, id, owner))) await block(admin, id, owner);
    return {};
  });
}
