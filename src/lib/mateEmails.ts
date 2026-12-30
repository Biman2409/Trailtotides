// Emails about Trail Mates: a request, a group invite, or a message nobody has read. Sent after the
// page has answered, at most once in a while per person, and never with what was written.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMateEmail, type MateEmail } from "@/lib/email";
import { MATE_EMAILS } from "@/lib/features";
import { faceOf, isBanned } from "@/lib/peopleServer";
import { rateLimitShared } from "@/lib/rateLimit";

const HOUR = 3600_000;
/** Someone with the chat open reads it within seconds, and needs no email */
const GRACE = 25_000;

export async function emailMate(admin: SupabaseClient, n: { to: string; from: string; kind: MateEmail["kind"]; group?: { name: string; code: string }; message?: string }) {
  if (!MATE_EMAILS) return;
  try {
    if (n.message) {
      await new Promise((r) => setTimeout(r, GRACE));
      const { data } = await admin.from("mate_messages").select("read_at").eq("id", n.message).maybeSingle();
      if (!data || data.read_at) return;
    }
    const [{ data: wants, error }, { data: to }, { data: from }, { data: names }] = await Promise.all([
      admin.from("member_privacy").select("mate_emails").eq("user_id", n.to).maybeSingle(),
      admin.auth.admin.getUserById(n.to), admin.auth.admin.getUserById(n.from),
      admin.from("profiles").select("id, username").in("id", [n.to, n.from]),
    ]);
    // Can't tell whether they want it means no email
    if (error || wants?.mate_emails === false || !to.user?.email || isBanned(to.user) || !from.user) return;
    // One about each person and kind every 12 hours, and never more than six a day in all
    if (!(await rateLimitShared(`mate-email:${n.kind}:${n.to}:${n.from}${n.group ? `:${n.group.code}` : ""}`, 1, 12 * HOUR)).allowed) return;
    if (!(await rateLimitShared(`mate-email:${n.to}`, 6, 24 * HOUR)).allowed) return;
    const name = (id: string) => (names ?? []).find((p) => p.id === id)?.username ?? null;
    const who = faceOf(from.user, name(n.from));
    const res = await sendMateEmail(to.user.email, { kind: n.kind, hello: faceOf(to.user, name(n.to)).name.split(/\s+/)[0], from: who.name, username: who.username, group: n.group });
    if ("error" in res) console.error("mate email:", res.error);
  } catch (e) { console.error("mate email:", e); }
}
