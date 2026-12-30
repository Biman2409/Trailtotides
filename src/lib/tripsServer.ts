// Reading a group's plan. The caller has checked that `me` is in the group.
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { adventureCard, canSee, circleOf, facesOf, shows } from "@/lib/matesServer";
import { adventures } from "@/lib/data";
import { listFrom } from "@/lib/userLists";
import { isAdult } from "@/lib/people";
import { countdown, daysLong, phaseOf, type GroupMessage, type GroupPlan } from "@/lib/trips";

export const todayHere = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const CHAT_PAGE = 60;

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

export async function tripLogOf(admin: SupabaseClient, userId: string): Promise<{ slug: string; date: string }[]> {
  return (await listFrom<{ slug: string; date: string }>(await admin.storage.from("wishlists").download(`triplog-${userId}.json`))) ?? [];
}

/** The trip a group has settled on, with where it stands today */
export function tripOf(row: { trip_slug: string | null; trip_start: string | null }, today = todayHere()): GroupPlan["trip"] {
  const card = adventureCard(row.trip_slug);
  if (!card || !row.trip_start) return null;
  const length = daysLong(adventures.find((a) => a.slug === card.slug)!.durationDays), phase = phaseOf(row.trip_start, length, today);
  return { ...card, start: row.trip_start, length, phase, when: countdown(phase) };
}

/** One page of the group's chat, oldest first */
export async function groupChat(admin: SupabaseClient, group: string, before?: string): Promise<{ messages: GroupMessage[]; more: boolean }> {
  let q = admin.from("group_messages").select("id, sender_id, body, created_at").eq("group_id", group).order("created_at", { ascending: false }).limit(CHAT_PAGE + 1);
  if (before) q = q.lt("created_at", before);
  const rows = must(await q);
  return { more: rows.length > CHAT_PAGE, messages: rows.slice(0, CHAT_PAGE).reverse().map((m) => ({ id: m.id, from: m.sender_id, body: m.body, at: m.created_at })) };
}

export async function planFor(admin: SupabaseClient, user: User, group: string): Promise<GroupPlan> {
  const me = user.id, today = todayHere(), open = isAdult(user);
  const [g, seats, dates, packing, chat, seen] = await Promise.all([
    admin.from("match_groups").select("owner_id, trip_slug, trip_start").eq("id", group).single().then(must),
    admin.from("match_group_members").select("user_id, joined_at").eq("group_id", group).then(must),
    admin.from("group_dates").select("id, day, added_by").eq("group_id", group).gte("day", today).order("day").then(must),
    admin.from("group_packing").select("id, item, taker_id, done, added_by").eq("group_id", group).order("created_at").then(must),
    open ? groupChat(admin, group) : { messages: [], more: false },
    admin.from("group_seen").select("seen_at").eq("group_id", group).eq("user_id", me).maybeSingle(),
  ]);
  const votes = dates.length ? must(await admin.from("group_date_votes").select("date_id, user_id").in("date_id", dates.map((d) => d.id))) : [];
  // What people who have left said or promised no longer counts
  const here = new Set(seats.map((s) => s.user_id as string)), runs = g.owner_id === me;
  const since = seen.data?.seen_at ?? seats.find((s) => s.user_id === me)?.joined_at ?? "";
  const trip = tripOf(g, today);
  return {
    today, trip,
    dates: dates.map((d) => ({ id: d.id, day: d.day, yes: votes.filter((v) => v.date_id === d.id && here.has(v.user_id)).map((v) => v.user_id), canRemove: runs || d.added_by === me })),
    packing: packing.map((p) => ({ id: p.id, item: p.item, taker: p.taker_id && here.has(p.taker_id) ? p.taker_id : null, done: p.done, canRemove: runs || p.added_by === me })),
    chat: { open, ...chat, unread: chat.messages.filter((m) => m.from !== me && Date.parse(m.at) > Date.parse(since || "1970-01-01")).length },
    after: trip?.phase.at === "after" ? await afterTrip(admin, me, [...here], trip.slug) : null,
  };
}

/** Back home: is it in your log, and which mates from the group could share a stamp with you? */
async function afterTrip(admin: SupabaseClient, me: string, people: string[], slug: string): Promise<GroupPlan["after"]> {
  const circle = await circleOf(admin, me);
  // Whether someone has logged a trip is theirs to show, so only mates whose profile you can open
  const mates = people.filter((id) => id !== me && circle.mates.has(id) && canSee(circle, id) && shows(circle, id, "passport"));
  const [mine, faces, stamps, logs] = await Promise.all([
    tripLogOf(admin, me), facesOf(admin, mates),
    mates.length ? admin.from("done_together").select("asker_id, other_id, status").eq("slug", slug).or(`asker_id.eq.${me},other_id.eq.${me}`).then(must) : [],
    Promise.all(mates.map((id) => tripLogOf(admin, id))),
  ]);
  return {
    done: mine.some((t) => t.slug === slug),
    mates: mates.flatMap((id, n) => {
      const face = faces.get(id), stamp = stamps.find((s) => s.asker_id === id || s.other_id === id);
      // A "no" is never announced: it reads as asked
      return face ? [{ username: face.username, name: face.name, done: logs[n].some((t) => t.slug === slug), stamp: !stamp ? "none" as const : stamp.status === "confirmed" ? "yes" as const : "asked" as const }] : [];
    }),
  };
}
