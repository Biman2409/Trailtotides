// Reading mate challenges, for the people in them
import type { SupabaseClient } from "@supabase/supabase-js";
import { canSee, circleOf, facesOf } from "@/lib/matesServer";
import { tripLogOf, todayHere } from "@/lib/tripsServer";
import { progress, type Challenge } from "@/lib/challenges";

const KEEP_DAYS = 30;

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

/** Challenges you're in or asked to join, running first; finished ones stay for a month */
export async function challengesFor(admin: SupabaseClient, me: string): Promise<Challenge[]> {
  const today = todayHere(), since = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString().slice(0, 10);
  const seats = must(await admin.from("challenge_members").select("challenge_id, status").eq("user_id", me).in("status", ["asked", "in"]).limit(100));
  if (!seats.length) return [];
  const rows = must(await admin.from("mate_challenges").select("*").in("id", seats.map((s) => s.challenge_id)).gte("ends", since).order("ends").limit(30));
  if (!rows.length) return [];
  const [circle, members] = await Promise.all([
    circleOf(admin, me),
    admin.from("challenge_members").select("challenge_id, user_id, status").in("challenge_id", rows.map((r) => r.id)).order("created_at").then(must),
  ]);
  const shown = members.filter((m) => !circle.blocked.has(m.user_id));
  const racing = [...new Set(shown.filter((m) => m.status === "in").map((m) => m.user_id as string))];
  const [faces, logs] = await Promise.all([facesOf(admin, [...racing, ...rows.map((r) => r.owner_id)]), Promise.all(racing.map((id) => tripLogOf(admin, id)))]);
  const logOf = new Map(racing.map((id, n) => [id, logs[n]]));
  return rows.flatMap((r): Challenge[] => {
    const status = seats.find((s) => s.challenge_id === r.id)!.status, owner = faces.get(r.owner_id);
    if (circle.blocked.has(r.owner_id) || !owner || (status === "asked" && r.ends < today)) return [];
    const inside = shown.filter((m) => m.challenge_id === r.id);
    return [{
      id: r.id, goal: r.goal, starts: r.starts, ends: r.ends, mine: r.owner_id === me, over: r.ends < today,
      asked: status === "asked" ? owner.name : null,
      waiting: inside.filter((m) => m.status === "asked").length,
      // Joining shares your count with the others in it; numbers wait until you've joined too
      people: inside.filter((m) => m.status === "in").flatMap((m) => {
        const f = faces.get(m.user_id);
        return f ? [{ name: f.name, me: m.user_id === me, username: canSee(circle, m.user_id) ? f.username : null, avatarId: f.avatarId, avatarUrl: f.avatarUrl, done: status === "asked" ? 0 : progress(logOf.get(m.user_id) ?? [], r) }] : [];
      }).sort((a, b) => b.done - a.done),
    }];
  }).sort((a, b) => Number(a.over) - Number(b.over));
}
