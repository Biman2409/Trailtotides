"use server";

import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { SAY } from "@/lib/messages";
import { ADULTS_ONLY } from "@/lib/people";
import { confirmAdult, mateRow, privacyOf } from "@/lib/peopleServer";
import { linkOwner } from "@/lib/mateLinks";
import { notify } from "@/lib/matesServer";

/** Joining through a friend's link counts as brought by them for this long after signing up */
const NEW_FOR = 7 * 24 * 3600_000;

// Your personal invite link: whoever opens it can become your Trail Mate in one tap, because
// sending it was you saying yes.

type Result = { error?: string };
const DEAD = "This link doesn't work any more. Ask your friend for a new one.";

async function signedIn() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return user;
}

/** Opens a private profile to Trail Mates, which being mates needs, and which the page has said */
async function openToMates(admin: ReturnType<typeof createAdminClient>, id: string) {
  if ((await privacyOf(admin, id)).visibility !== "private") return;
  const { error } = await admin.from("member_privacy").upsert({ user_id: id, visibility: "mates", updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
}

/** Your link's code, made the first time. `fresh` replaces it, so the old link stops working. */
export async function myInviteLink(input: { adult?: boolean; fresh?: boolean }): Promise<Result & { code?: string }> {
  const parsed = z.object({ adult: z.boolean().optional(), fresh: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const user = await signedIn();
  if (!user) return { error: SAY.loggedOut };
  try {
    const admin = createAdminClient(), { data: me } = await admin.from("profiles").select("username, role").eq("id", user.id).maybeSingle();
    if (!me?.username) return { error: "Pick a username in Settings first, so your friends can tell it's you." };
    if (me.role === "operator") return { error: "Trail Mates is for travellers, so operator accounts don't have an invite link." };
    if (!(await confirmAdult(admin, user, parsed.data.adult))) return { error: ADULTS_ONLY };
    const { data: have, error } = await admin.from("mate_links").select("code").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    await openToMates(admin, user.id);
    if (have && !parsed.data.fresh) return { code: have.code };
    const { allowed } = await rateLimitShared(`mate-link:${user.id}`, 10, 24 * 3600_000);
    if (!allowed) return { error: "That's enough new links for one day. The last one still works." };
    const code = randomBytes(6).toString("hex");
    const { error: failed } = await admin.from("mate_links").upsert({ user_id: user.id, code, created_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (failed) throw failed;
    return { code };
  } catch (e) { console.error("invite link:", e); return { error: SAY.oops }; }
}

export async function acceptInviteLink(input: { code: string; adult?: boolean }): Promise<Result> {
  const parsed = z.object({ code: z.string().max(40), adult: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) return { error: SAY.stale };
  const user = await signedIn();
  if (!user) return { error: SAY.loggedOut };
  try {
    const admin = createAdminClient();
    const owner = await linkOwner(admin, parsed.data.code, user.id);
    if (!owner) return { error: DEAD };
    if (owner.id === user.id) return { error: "That's your own link. You two already get along." };
    const { data: me } = await admin.from("profiles").select("username, role").eq("id", user.id).maybeSingle();
    if (me?.role === "operator") return { error: "Trail Mates is for travellers, so operator accounts can't join in." };
    if (!me?.username) return { error: "Pick a username in Settings first, so your friend can tell it's you." };
    if (!(await confirmAdult(admin, user, parsed.data.adult))) return { error: ADULTS_ONLY };
    const { allowed } = await rateLimitShared(`mate-link-use:${user.id}`, 15, 24 * 3600_000);
    if (!allowed) return { error: "That's plenty of new people for one day. Pick this up again tomorrow." };
    await openToMates(admin, user.id);

    const row = await mateRow(admin, user.id, owner.id), now = new Date().toISOString();
    if (row?.status === "accepted") return {};
    const { data, error } = row
      ? await admin.from("trail_mates").update({ status: "accepted", withdrawn: false, responded_at: now }).eq("id", row.id).select("id").single()
      : await admin.from("trail_mates").insert({ requester_id: owner.id, addressee_id: user.id, status: "accepted", responded_at: now, note: "" }).select("id").single();
    // Blocked in that same moment reads like a link that's gone
    if (error) { if (/blocked/.test(error.message)) return { error: DEAD }; throw error; }
    await notify(admin, { user: owner.id, actor: user.id, kind: "accepted", ref: data.id });
    // The first friend to bring a new member gets the credit; a second one's row is turned away
    if (Date.now() - Date.parse(user.created_at) < NEW_FOR) {
      const { error: credit } = await admin.from("xp_awards").insert({ user_id: owner.id, action: "invite", ref: createHash("md5").update(user.id).digest("hex") });
      if (credit && credit.code !== "23505") console.error("invite credit:", credit.message);
    }
    revalidatePath("/trail-mates");
    return {};
  } catch (e) { console.error("accept invite link:", e); return { error: SAY.oops }; }
}
