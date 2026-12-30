// Reading member profiles on the server. Everything that shows one person to another goes through
// here, so the privacy setting and blocks are checked in one place.
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { accessFor, isAdult, relationOf, type MateRow, isSection, SECTIONS, type Relation, type Section, type Visibility } from "./people";

const NAME_RE = /^[a-z0-9_.-]{3,20}$/i;

/** `shown`: the sections others get, once they may open the profile at all */
export interface Privacy { visibility: Visibility; shown: Section[]; mateEmails: boolean }

/** The sections on show, from a member_privacy row */
export function shownIn(row: { hidden?: unknown; show_wishlist?: unknown } | null | undefined): Section[] {
  const hidden = (Array.isArray(row?.hidden) ? row.hidden : []).filter(isSection);
  return SECTIONS.map((s) => s.key).filter((k) => (k === "wishlist" ? row?.show_wishlist === true : !hidden.includes(k)));
}

export async function privacyOf(admin: SupabaseClient, userId: string): Promise<Privacy> {
  const { data, error } = await admin.from("member_privacy").select("visibility, show_wishlist, hidden, mate_emails").eq("user_id", userId).maybeSingle();
  // Can't tell means private
  if (error) console.error("member privacy:", error.message);
  return { visibility: (data?.visibility as Visibility | undefined) ?? "private", shown: error ? [] : shownIn(data), mateEmails: data?.mate_emails !== false };
}

/** Meeting other members needs the person's word, once, that they're 18 or over. False means they haven't given it. */
export async function confirmAdult(admin: SupabaseClient, user: User, confirmed: boolean | undefined): Promise<boolean> {
  if (isAdult(user)) return true;
  if (!confirmed) return false;
  const { error } = await admin.auth.admin.updateUserById(user.id, { app_metadata: { adult_confirmed_at: new Date().toISOString() } });
  if (error) throw error;
  return true;
}

/** The account behind a username, whatever its privacy: callers decide what may be shown */
export async function accountByUsername(admin: SupabaseClient, username: string): Promise<{ id: string; username: string; role: string } | null> {
  if (!NAME_RE.test(username)) return null;
  // "_" is a wildcard here, and usernames have them
  const { data, error } = await admin.from("profiles").select("id, username, role").ilike("username", username.replace(/_/g, "\\_")).limit(5);
  if (error) throw error;
  return data.find((p) => p.username === username) ?? data[0] ?? null;
}

export async function mateRow(admin: SupabaseClient, a: string, b: string): Promise<MateRow | null> {
  const { data, error } = await admin.from("trail_mates").select("*").in("requester_id", [a, b]).in("addressee_id", [a, b]).maybeSingle();
  if (error) throw error;
  return data as MateRow | null;
}

/** A block in either direction */
export async function blockedBetween(admin: SupabaseClient, a: string, b: string): Promise<boolean> {
  const { data, error } = await admin.from("member_blocks").select("blocker_id").in("blocker_id", [a, b]).in("blocked_id", [a, b]).limit(1);
  if (error) throw error;
  return data.length > 0;
}

export interface Person {
  user: User;
  username: string;
  name: string;
  avatarId: number | null;
  avatarUrl: string | null;
  privacy: Privacy;
  relation: Relation;
  mate: MateRow | null;
  access: "full" | "card";
}

export const isBanned = (u: User) => !!u.banned_until && new Date(u.banned_until) > new Date();

export function faceOf(u: Pick<User, "user_metadata"> | null | undefined, username: string | null) {
  const m = u?.user_metadata ?? {};
  return {
    username: username ?? "",
    name: String(m.full_name || username || "Explorer").slice(0, 100),
    avatarId: Number.isInteger(m.avatar_id) && m.avatar_id > 0 ? (m.avatar_id as number) : null,
    avatarUrl: typeof m.avatar_url === "string" ? m.avatar_url : null,
  };
}

/** Someone as `viewer` may see them, or null: private, blocked, banned and unknown all look the same */
export async function personFor(admin: SupabaseClient, viewer: string, username: string): Promise<Person | null> {
  const account = await accountByUsername(admin, username);
  if (!account || (account.role === "operator" && account.id !== viewer)) return null;
  const self = account.id === viewer;
  const [privacy, row, blocked, { data }] = await Promise.all([
    privacyOf(admin, account.id),
    self ? null : mateRow(admin, viewer, account.id),
    self ? false : blockedBetween(admin, viewer, account.id),
    admin.auth.admin.getUserById(account.id),
  ]);
  if (!data.user || blocked || (!self && isBanned(data.user))) return null;
  const relation: Relation = self ? "self" : relationOf(row, viewer);
  const access = accessFor(privacy.visibility, relation);
  if (access === "hidden") return null;
  return { user: data.user, ...faceOf(data.user, account.username), privacy, relation, mate: row, access };
}

/** Usernames to link for the people behind a list of posts. Anyone not in the map stays plain text. */
export async function peopleLinks(admin: SupabaseClient, viewer: string | undefined, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((i): i is string => !!i))];
  if (!wanted.length) return new Map();
  const { data, error } = await admin.rpc("people_links", { p_viewer: viewer ?? null, p_ids: wanted });
  if (error) { console.error("people links:", error.message); return new Map(); }
  return new Map((data as { id: string; username: string }[]).map((r) => [r.id, r.username]));
}

export interface MateCard {
  id: string;
  username: string;
  name: string;
  avatarId: number | null;
  avatarUrl: string | null;
  note: string;
  since: string;
  /** Their profile can be opened */
  open: boolean;
}
export interface MateLists { received: MateCard[]; sent: MateCard[]; mates: MateCard[]; blocked: { username: string; name: string }[] }

/** Everything on someone's own Trail Mates page */
export async function mateLists(admin: SupabaseClient, me: string): Promise<MateLists> {
  const [{ data: rows, error }, { data: blocks }] = await Promise.all([
    admin.from("trail_mates").select("*").or(`requester_id.eq.${me},addressee_id.eq.${me}`).order("created_at", { ascending: false }).limit(500),
    admin.from("member_blocks").select("blocked_id").eq("blocker_id", me).order("created_at", { ascending: false }),
  ]);
  if (error) throw error;
  const other = (r: MateRow) => (r.requester_id === me ? r.addressee_id : r.requester_id);
  const shown = (rows as MateRow[]).map((r) => ({ r, rel: relationOf(r, me) })).filter((x) => x.rel !== "none");
  const ids = [...new Set([...shown.map((x) => other(x.r)), ...(blocks ?? []).map((b) => b.blocked_id as string)])];
  if (!ids.length) return { received: [], sent: [], mates: [], blocked: [] };

  const [{ data: names }, { data: privacy }, users] = await Promise.all([
    admin.from("profiles").select("id, username").in("id", ids),
    admin.from("member_privacy").select("user_id, visibility").in("user_id", ids),
    Promise.all(ids.map((id) => admin.auth.admin.getUserById(id).then((u) => u.data.user))),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id as string, n.username as string | null]));
  const seen = new Map((privacy ?? []).map((p) => [p.user_id as string, p.visibility as Visibility]));
  const userOf = new Map(users.flatMap((u) => (u ? [[u.id, u] as const] : [])));

  const cards = shown.flatMap(({ r, rel }) => {
    const id = other(r), u = userOf.get(id);
    if (!u || isBanned(u)) return [];
    const face = faceOf(u, nameOf.get(id) ?? null);
    return [{ rel, card: { ...face, id: r.id, // The hello has done its job once it is accepted
      note: rel === "mates" ? "" : r.note, since: rel === "mates" ? r.responded_at ?? r.created_at : r.created_at, open: !!face.username && accessFor(seen.get(id) ?? "private", rel) !== "hidden" } }];
  });
  const of = (rel: Relation) => cards.filter((c) => c.rel === rel).map((c) => c.card);
  return {
    received: of("received"), sent: of("sent"), mates: of("mates"),
    blocked: (blocks ?? []).flatMap((b) => { const f = faceOf(userOf.get(b.blocked_id), nameOf.get(b.blocked_id) ?? null); return f.username ? [{ username: f.username, name: f.name }] : []; }),
  };
}

/** Requests waiting for this person's answer */
export async function waitingRequests(admin: SupabaseClient, me: string): Promise<number> {
  const { count } = await admin.from("trail_mates").select("id", { count: "exact", head: true }).eq("addressee_id", me).eq("status", "pending");
  return count ?? 0;
}
