// Emails about Trail Mates: a request, a group invite, or a message nobody has read. Sent after the
// page has answered, at most once in a while per person, and never with what was written.
// Likes, comments and other news are in newsServer.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMateEmail, type MateEmail } from "@/lib/email";
import { MATE_EMAILS } from "@/lib/features";
import { faceOf, isBanned } from "@/lib/peopleServer";
import { rateLimitShared } from "@/lib/rateLimit";

const HOUR = 3600_000;
/** Someone with the chat open reads it within seconds, and needs no email */
const GRACE = 25_000;

/** Where to write to someone, or null when they don't want emails, are banned, or we can't tell */
export async function recipient(admin: SupabaseClient, id: string): Promise<{ email: string; hello: string } | null> {
  const [{ data: wants, error }, { data }, { data: profile }] = await Promise.all([
    admin.from("member_privacy").select("mate_emails").eq("user_id", id).maybeSingle(),
    admin.auth.admin.getUserById(id),
    admin.from("profiles").select("username").eq("id", id).maybeSingle(),
  ]);
  if (error || wants?.mate_emails === false || !data.user?.email || isBanned(data.user)) return null;
  return { email: data.user.email, hello: faceOf(data.user, profile?.username ?? null).name.split(/\s+/)[0] };
}

/** A ceiling nobody normal reaches, so one busy person can't fill someone's inbox */
export const underDailyLimit = async (id: string) => (await rateLimitShared(`mate-email:${id}`, 40, 24 * HOUR)).allowed;

export async function emailMate(admin: SupabaseClient, n: { to: string; from: string; kind: MateEmail["kind"]; group?: { name: string; code: string }; message?: string }) {
  if (!MATE_EMAILS) return;
  try {
    if (n.message) {
      await new Promise((r) => setTimeout(r, GRACE));
      const { data } = await admin.from("mate_messages").select("read_at").eq("id", n.message).maybeSingle();
      if (!data || data.read_at) return;
    }
    const [to, { data: from }, { data: name }] = await Promise.all([
      recipient(admin, n.to), admin.auth.admin.getUserById(n.from), admin.from("profiles").select("username").eq("id", n.from).maybeSingle(),
    ]);
    if (!to || !from.user) return;
    // A chat gets one email every half hour, not one per line; the same request or invite, one every 12 hours
    if (!(await rateLimitShared(`mate-email:${n.kind}:${n.to}:${n.from}${n.group ? `:${n.group.code}` : ""}`, 1, n.kind === "message" ? HOUR / 2 : 12 * HOUR)).allowed) return;
    if (!(await underDailyLimit(n.to))) return;
    const who = faceOf(from.user, name?.username ?? null);
    const res = await sendMateEmail(to.email, { kind: n.kind, hello: to.hello, from: who.name, username: who.username, avatarId: who.avatarId, group: n.group });
    if ("error" in res) console.error("mate email:", res.error);
  } catch (e) { console.error("mate email:", e); }
}
