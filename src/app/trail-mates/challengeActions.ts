"use server";

import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { SAY } from "@/lib/messages";
import { isAdult } from "@/lib/people";
import { accountByUsername, mateRow } from "@/lib/peopleServer";
import { notify } from "@/lib/newsServer";
import { endChoices, MAX_GOAL, MAX_IN_CHALLENGE, MAX_RUNNING } from "@/lib/challenges";
import { todayHere } from "@/lib/tripsServer";

type Result = { error?: string };
const GONE = "That challenge isn't there any more. Refresh the page.";

async function act(fn: (me: string, admin: ReturnType<typeof createAdminClient>, adult: boolean) => Promise<Result>): Promise<Result> {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return { error: SAY.loggedOut };
  try { return await fn(user.id, createAdminClient(), isAdult(user)); }
  catch (e) { console.error("challenge:", e); return { error: SAY.oops }; }
}

export async function startChallenge(input: { goal: number; ends: string; to: string[] }): Promise<Result> {
  const today = todayHere();
  const parsed = z.object({
    goal: z.number().int().min(1).max(MAX_GOAL), ends: z.string().refine((d) => endChoices(today).some((c) => c.day === d)),
    to: z.array(z.string().trim().min(3).max(20)).min(1).max(MAX_IN_CHALLENGE - 1),
  }).safeParse(input);
  if (!parsed.success) return { error: `Pick at least one mate, and a number from 1 to ${MAX_GOAL}.` };
  const { goal, ends, to } = parsed.data;
  return act(async (me, admin, adult) => {
    if (!adult) return { error: "Challenges are for adults. Confirm you're 18 or over in Settings first." };
    const { count, error } = await admin.from("mate_challenges").select("id", { count: "exact", head: true }).eq("owner_id", me).gte("ends", today);
    if (error) throw error;
    if ((count ?? 0) >= MAX_RUNNING) return { error: `You have ${MAX_RUNNING} challenges running. Finish one, or end one, before the next.` };
    const { allowed } = await rateLimitShared(`challenge:${me}`, 10, 24 * 3600_000);
    if (!allowed) return { error: "That's a lot of challenges for one day. Try again tomorrow." };
    const others = await Promise.all([...new Set(to)].map(async (u) => {
      const a = await accountByUsername(admin, u);
      return a && a.id !== me && (await mateRow(admin, me, a.id))?.status === "accepted" ? a.id : null;
    }));
    if (others.some((o) => !o)) return { error: "One of them isn't your Trail Mate any more. Refresh the page and pick again." };
    const { data: c, error: failed } = await admin.from("mate_challenges").insert({ owner_id: me, goal, starts: today, ends }).select("id").single();
    if (failed) throw failed;
    const { error: seats } = await admin.from("challenge_members").insert([{ challenge_id: c.id, user_id: me, status: "in" }, ...others.map((o) => ({ challenge_id: c.id, user_id: o, status: "asked" }))]);
    if (seats) { await admin.from("mate_challenges").delete().eq("id", c.id); throw seats; }
    await Promise.all(others.map((o) => notify(admin, { user: o!, actor: me, kind: "challenge_ask", ref: c.id })));
    return {};
  });
}

/** Yes puts you in, and shares your count with the others. No, or leaving later, isn't announced. */
export async function answerChallenge(id: string, yes: boolean): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (me, admin) => {
    const { data, error } = await admin.from("challenge_members").update({ status: yes ? "in" : "out" }).eq("challenge_id", id).eq("user_id", me).in("status", yes ? ["asked"] : ["asked", "in"]).select("challenge_id");
    if (error) throw error;
    if (!data.length) return { error: GONE };
    if (yes) {
      const { data: c } = await admin.from("mate_challenges").select("owner_id").eq("id", id).maybeSingle();
      if (c) await notify(admin, { user: c.owner_id, actor: me, kind: "challenge_join", ref: id });
    }
    return {};
  });
}

/** Whoever started it can call it off, for everyone */
export async function endChallenge(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { error: SAY.stale };
  return act(async (me, admin) => {
    const { error } = await admin.from("mate_challenges").delete().eq("id", id).eq("owner_id", me);
    if (error) throw error;
    return {};
  });
}
