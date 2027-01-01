// Reading chats, news, the Campfire and who's up for company. As in peopleServer, everything one
// person sees about another passes the privacy setting and blocks here.
import type { SupabaseClient } from "@supabase/supabase-js";
import { adventures } from "@/lib/data";
import { accountByUsername, blockedBetween, faceOf, isBanned, mateRow, shownIn, waitingRequests } from "@/lib/peopleServer";
import { communityCounts, type PhotoRow } from "@/lib/photosServer";
import { personHref, relationOf, type MateRow, type Section, type Visibility } from "@/lib/people";
import { groupMatches, MAX_GROUP } from "@/lib/fitness";
import { seatAce } from "@/lib/matchGroups";
import { aceOf, acesOf, saved } from "@/lib/personPage";
import { getTierLabel } from "@/lib/tiers";
import { tripOf } from "@/lib/tripsServer";
import {
  chatHref, groupPhotos, GROUPS, preview, thisMonth,
  type AdventureCard, type CampfireItem, type CampfirePage, type ChatMessage, type ChatSummary, type ChatThread, type CompanyPost, type Face, type Found, type GroupInvite, type Invitee, type MateExtra, type MateGroup, type MateGroups, type NewsItem, type NewsKind,
} from "@/lib/mates";

const bySlug = new Map(adventures.map((a) => [a.slug, a]));
export const isAdventure = (slug: string) => bySlug.has(slug);
export function adventureCard(slug: string | null | undefined): AdventureCard | undefined {
  const a = slug ? bySlug.get(slug) : undefined;
  return a && { slug: a.slug, name: a.name, image: a.heroImage, line: `${a.durationDays} · ${a.state}` };
}

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

/** Everyone `me` is mates with, blocked with, and whose profile is open to anyone */
export interface Circle { me: string; mates: Set<string>; blocked: Set<string>; open: Map<string, Visibility>; /** What each open profile has on it */ shown: Map<string, Section[]> }
export async function circleOf(admin: SupabaseClient, me: string): Promise<Circle> {
  const [mates, blocks, open] = await Promise.all([
    admin.from("trail_mates").select("requester_id, addressee_id").eq("status", "accepted").or(`requester_id.eq.${me},addressee_id.eq.${me}`).limit(1000),
    admin.from("member_blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`).limit(1000),
    admin.from("member_privacy").select("user_id, visibility, show_wishlist, hidden").neq("visibility", "private").order("updated_at", { ascending: false }).limit(1000),
  ]);
  return {
    me,
    mates: new Set(must(mates).map((r) => (r.requester_id === me ? r.addressee_id : r.requester_id) as string)),
    blocked: new Set(must(blocks).map((r) => (r.blocker_id === me ? r.blocked_id : r.blocker_id) as string)),
    open: new Map(must(open).map((r) => [r.user_id as string, r.visibility as Visibility])),
    shown: new Map(must(open).map((r) => [r.user_id as string, shownIn(r)])),
  };
}

/** May see this person's whole profile, and so what they do */
export function canSee(c: Circle, id: string): boolean {
  if (id === c.me) return true;
  if (c.blocked.has(id)) return false;
  const v = c.open.get(id);
  return v === "public" || (v === "mates" && c.mates.has(id));
}
/** Hasn't hidden this section. Whether you may open their profile at all is canSee's question. */
export const shows = (c: Circle, id: string, section: Section) => id === c.me || !!c.shown.get(id)?.includes(section);
/** Open enough to be asked: they show at least their name and picture */
const canAsk = (c: Circle, id: string) => id !== c.me && !c.blocked.has(id) && c.open.has(id);

/** Names and pictures. Banned people, operators and accounts without a username are left out. */
export async function facesOf(admin: SupabaseClient, ids: string[]): Promise<Map<string, Face>> {
  const wanted = [...new Set(ids)];
  if (!wanted.length) return new Map();
  const [profiles, users] = await Promise.all([
    admin.from("profiles").select("id, username, role").in("id", wanted),
    Promise.all(wanted.map((id) => admin.auth.admin.getUserById(id).then((u) => u.data.user))),
  ]);
  const row = new Map(must(profiles).map((p) => [p.id as string, p]));
  return new Map(users.flatMap((u) => {
    const p = u && row.get(u.id);
    return u && p?.username && p.role !== "operator" && !isBanned(u) ? [[u.id, faceOf(u, p.username)] as const] : [];
  }));
}

// ── What's waiting ─────────────────────────────────────────────────────────────

export interface MateCounts { requests: number; chats: number; news: number; /** Group invites, which are chat messages too */ groups: number; /** Unread messages inside groups */ groupChat: number }
export async function mateCounts(admin: SupabaseClient, me: string): Promise<MateCounts> {
  const unread = (table: string, column: string) => admin.from(table).select("id", { count: "exact", head: true }).eq(column, me).is("read_at", null).then((r) => r.count ?? 0);
  // An invite is a message too, so it counts at Chats as well: the menu's total leaves `groups` out
  const [requests, chats, news, groups, groupChat] = await Promise.all([
    waitingRequests(admin, me), unread("mate_messages", "recipient_id"), unread("notifications", "user_id"),
    admin.from("mate_messages").select("id", { count: "exact", head: true }).eq("recipient_id", me).eq("kind", "group").is("read_at", null).then((r) => r.count ?? 0),
    groupUnread(admin, me).then((m) => [...m.values()].reduce((a, b) => a + b, 0)),
  ]);
  return { requests, chats, news, groups, groupChat };
}

/** Unread messages in each of your groups, by group id */
async function groupUnread(admin: SupabaseClient, me: string): Promise<Map<string, number>> {
  const { data, error } = await admin.rpc("group_unread", { p_me: me });
  if (error) { console.error("group unread:", error.message); return new Map(); }
  return new Map((data as { group_id: string; unread: number }[]).map((r) => [r.group_id, Number(r.unread)]));
}

/** After a block: out of each other's groups and challenges. The blocked person leaves the ones the
 *  blocker runs; the blocker leaves the rest. Levels and chats in a group are for everyone in it. */
export async function partWays(admin: SupabaseClient, blocker: string, blocked: string) {
  const both = [blocker, blocked];
  const shared = async (table: string, key: string) => {
    const rows = must(await admin.from(table).select(`${key}, user_id`).in("user_id", both).limit(1000)) as unknown as Record<string, string>[];
    const theirs = new Set(rows.filter((r) => r.user_id === blocked).map((r) => r[key]));
    return rows.filter((r) => r.user_id === blocker && theirs.has(r[key])).map((r) => r[key]);
  };
  for (const [seats, key, table] of [["match_group_members", "group_id", "match_groups"], ["challenge_members", "challenge_id", "mate_challenges"]] as const) {
    const ids = await shared(seats, key);
    if (!ids.length) continue;
    const mine = must(await admin.from(table).select("id").in("id", ids).eq("owner_id", blocker)).map((r) => r.id as string), rest = ids.filter((i) => !mine.includes(i));
    if (mine.length) must(await admin.from(seats).delete().eq("user_id", blocked).in(key, mine).select(key));
    if (rest.length) must(await admin.from(seats).delete().eq("user_id", blocker).in(key, rest).select(key));
  }
}

/** The adventure a photo or review is about */
export async function slugOf(admin: SupabaseClient, kind: "photo" | "review", id: string): Promise<string | null> {
  if (kind === "photo") return (await admin.from("adventure_photos").select("slug").eq("id", id).maybeSingle()).data?.slug ?? null;
  return (await admin.from("reviews").select("adventure_slug").eq("id", id).maybeSingle()).data?.adventure_slug ?? null;
}

export async function newsFor(admin: SupabaseClient, me: string): Promise<NewsItem[]> {
  const [rows, circle] = await Promise.all([
    admin.from("notifications").select("*").eq("user_id", me).order("created_at", { ascending: false }).limit(60).then(must),
    circleOf(admin, me),
  ]);
  const shown = rows.filter((r) => !circle.blocked.has(r.actor_id));
  const asks = shown.filter((r) => r.kind === "together_ask").map((r) => r.ref as string);
  const groupIds = [...new Set(shown.filter((r) => r.kind.startsWith("group_")).map((r) => r.ref as string))];
  const storySlugs = [...new Set(shown.filter((r) => r.kind.startsWith("story_")).map((r) => r.slug as string))];
  const [faces, pending, groups, stories] = await Promise.all([
    facesOf(admin, shown.map((r) => r.actor_id)),
    asks.length ? admin.from("done_together").select("id").in("id", asks).eq("status", "pending").then(must) : [],
    groupIds.length ? admin.from("match_groups").select("id, name, invite_code, match_group_members(user_id, display_name)").in("id", groupIds).then(must) : [],
    storySlugs.length ? admin.from("stories").select("slug, title").in("slug", storySlugs).eq("status", "published").then(must) : [],
  ]);
  const waiting = new Set(pending.map((p) => p.id as string));
  return shown.flatMap((r): NewsItem[] => {
    const kind = r.kind as NewsKind, face = faces.get(r.actor_id);
    if (!face) return [];
    // Likes don't say whose they are anywhere else on the site, so they don't here. Comments carry
    // a username in public; the full name is only for those who may see the profile.
    const like = kind.endsWith("_like"), seen = canSee(circle, r.actor_id) || circle.mates.has(r.actor_id);
    if (kind === "together_ask" && !waiting.has(r.ref)) return [];
    // Only while you're still in the group. In there they go by the name they picked for it.
    const group = groups.find((g) => g.id === r.ref), seats = (group?.match_group_members ?? []) as { user_id: string; display_name: string }[];
    if (kind.startsWith("group_") && !seats.some((s) => s.user_id === me)) return [];
    const seat = seats.find((s) => s.user_id === r.actor_id)?.display_name;
    const story = kind.startsWith("story_") ? stories.find((s) => s.slug === r.slug) : undefined;
    if (kind.startsWith("story_") && !story) return [];
    const profile = canSee(circle, r.actor_id) ? personHref(face.username) : "/trail-mates";
    return [{
      id: r.id, kind, at: r.created_at, fresh: !r.read_at,
      who: like ? "Someone" : seen ? face.name : seat ? seat : kind.endsWith("_comment") ? `@${face.username}` : "Someone",
      face: !like && seen ? face : null,
      adventure: (story?.title as string | undefined) ?? bySlug.get(r.slug)?.name ?? null,
      ...(group ? { group: group.name as string } : {}),
      href: story ? `/stories/${story.slug}${kind === "story_comment" ? "#comments" : ""}` : group ? `/matchmaker/group/${group.invite_code}` : kind.startsWith("challenge_") ? `${GROUPS}#challenges` : kind === "accepted" ? chatHref(face.username) : kind === "kudos" || kind === "moment_comment" ? "/trail-mates/campfire" : kind.startsWith("together") ? profile : `/experiences/${r.slug}#community`,
      ...(kind === "together_ask" ? { answer: r.ref as string } : {}),
    }];
  });
}

// ── Chat ───────────────────────────────────────────────────────────────────────

export async function chatsFor(admin: SupabaseClient, me: string): Promise<ChatSummary[]> {
  const [threads, circle] = await Promise.all([admin.rpc("mate_threads", { p_me: me }).then(must), circleOf(admin, me)]);
  type Row = { other_id: string; last_kind: string; last_body: string; last_mine: boolean; last_at: string; unread: number };
  const rows = (threads as Row[]).filter((t) => !circle.blocked.has(t.other_id));
  const quiet = [...circle.mates].filter((id) => !rows.some((t) => t.other_id === id));
  const faces = await facesOf(admin, [...rows.map((t) => t.other_id), ...quiet]);
  return [
    ...rows.sort((a, b) => b.last_at.localeCompare(a.last_at)).flatMap((t) => {
      const other = faces.get(t.other_id);
      return other ? [{ other, mates: circle.mates.has(t.other_id), last: preview(t.last_kind, t.last_body, t.last_mine), at: t.last_at, unread: t.unread }] : [];
    }),
    // Mates you haven't written to yet
    ...quiet.flatMap((id) => { const other = faces.get(id); return other ? [{ other, mates: true, last: "", at: null, unread: 0 }] : []; }),
  ];
}

const SHOWN = 100;
/** A chat with someone, or null when there isn't one to see: not mates and never were, or blocked.
 *  The latest messages, or the ones before a moment further back. */
export async function chatWith(admin: SupabaseClient, me: string, username: string, before?: string): Promise<(ChatThread & { otherId: string }) | null> {
  const account = await accountByUsername(admin, username);
  if (!account || account.id === me) return null;
  const id = account.id;
  let latest = admin.from("mate_messages").select("*").in("sender_id", [me, id]).in("recipient_id", [me, id]).order("created_at", { ascending: false }).limit(SHOWN + 1);
  if (before) latest = latest.lt("created_at", before);
  const [row, blocked, privacy, found, faces] = await Promise.all([
    mateRow(admin, me, id), blockedBetween(admin, me, id),
    admin.from("member_privacy").select("visibility").eq("user_id", id).maybeSingle(),
    latest.then(must),
    facesOf(admin, [id]),
  ]);
  const more = found.length > SHOWN, msgs = found.slice(0, SHOWN);
  const mates = row?.status === "accepted", other = faces.get(id);
  if (blocked || !other || (!mates && !msgs.length)) return null;

  const codes = msgs.filter((m) => m.kind === "group").map((m) => m.ref as string);
  const groups = codes.length ? must(await admin.from("match_groups").select("name, invite_code, match_group_members(user_id)").in("invite_code", codes)) : [];
  const group = new Map(groups.map((g) => [g.invite_code as string, { code: g.invite_code as string, name: g.name as string, people: (g.match_group_members as { user_id: string }[]).length, joined: (g.match_group_members as { user_id: string }[]).some((m) => m.user_id === me) }]));
  const v = privacy.data?.visibility as Visibility | undefined;
  return {
    otherId: id, other, mates, mateId: mates ? row!.id : null, more, open: v === "public" || (v === "mates" && mates),
    messages: msgs.reverse().map((m): ChatMessage => ({
      id: m.id, mine: m.sender_id === me, kind: m.kind, body: m.body, at: m.created_at,
      ...(m.kind === "adventure" ? { adventure: adventureCard(m.ref) } : {}),
      ...(m.kind === "group" ? { group: group.get(m.ref) ?? null } : {}),
    })),
  };
}

// ── Groups ─────────────────────────────────────────────────────────────────────

const INVITE_DAYS = 30;
type Seat = { group_id: string; user_id: string; display_name: string; ace: number[]; joined_at: string };

/** Your groups with where each has got to, and the ones mates have asked you to join */
export async function groupsFor(admin: SupabaseClient, me: string): Promise<MateGroups> {
  const since = new Date(Date.now() - INVITE_DAYS * 86400_000).toISOString();
  const [circle, seats, asks] = await Promise.all([
    circleOf(admin, me),
    admin.from("match_group_members").select("group_id").eq("user_id", me).limit(100).then(must),
    admin.from("mate_messages").select("sender_id, ref, created_at").eq("recipient_id", me).eq("kind", "group").eq("declined", false).gte("created_at", since).order("created_at", { ascending: false }).limit(50).then(must),
  ]);
  const mine = seats.map((s) => s.group_id as string);
  const asked = asks.filter((a) => circle.mates.has(a.sender_id) && !circle.blocked.has(a.sender_id));
  const [own, others] = await Promise.all([
    mine.length ? admin.from("match_groups").select("id, name, invite_code, owner_id, trip_slug, trip_start, created_at").in("id", mine).order("created_at", { ascending: false }).then(must) : [],
    asked.length ? admin.from("match_groups").select("id, name, invite_code").in("invite_code", asked.map((a) => a.ref as string)).then(must) : [],
  ]);
  const open = others.filter((g) => !mine.includes(g.id));
  const all = [...own, ...open].map((g) => g.id as string);
  if (!all.length) return { groups: [], invites: [] };
  const [members, picks, votes, unread] = await Promise.all([
    admin.from("match_group_members").select("group_id, user_id, display_name, ace, joined_at").in("group_id", all).order("joined_at").limit(1000).then(must) as unknown as Promise<Seat[]>,
    mine.length ? admin.from("match_group_picks").select("group_id, slug").in("group_id", mine).limit(1000).then(must) : [],
    mine.length ? admin.from("match_group_votes").select("group_id, slug, user_id, vote").in("group_id", mine).limit(5000).then(must) : [],
    groupUnread(admin, me),
  ]);
  // Pictures only for people whose profile you could open anyway; the rest go by their name in the group
  const known = members.map((m) => m.user_id).filter((id) => id === me || circle.mates.has(id) || canSee(circle, id));
  const [faces, aces] = await Promise.all([
    facesOf(admin, [...known, ...asked.map((a) => a.sender_id as string)]),
    acesOf(admin, members.filter((m) => mine.includes(m.group_id)).map((m) => m.user_id)),
  ]);

  const groups = own.map((g): MateGroup => {
    const seated = members.filter((m) => m.group_id === g.id), here = new Set(seated.map((m) => m.user_id));
    const list = picks.filter((p) => p.group_id === g.id && isAdventure(p.slug)).map((p) => {
      // Votes of people who have left don't count
      const cast = votes.filter((v) => v.group_id === g.id && v.slug === p.slug && here.has(v.user_id));
      return { slug: p.slug as string, yes: cast.filter((v) => v.vote === 1).length, no: cast.filter((v) => v.vote === -1).length, voted: cast.some((v) => v.user_id === me) };
    }).sort((a, b) => b.yes - b.no - (a.yes - a.no) || b.yes - a.yes);
    const lead = adventureCard(list[0]?.slug), trip = tripOf(g);
    return {
      code: g.invite_code, name: g.name, mine: g.owner_id === me, picks: list.length, toVote: list.filter((p) => !p.voted).length,
      people: seated.map((m) => ({ name: m.display_name, face: known.includes(m.user_id) ? faces.get(m.user_id) ?? null : null })),
      lead: lead ? { ...lead, yes: list[0].yes } : null, unread: unread.get(g.id) ?? 0,
      trip: trip && { slug: trip.slug, name: trip.name, image: trip.image, line: trip.line, start: trip.start, when: trip.when, over: trip.phase.at === "after" },
      ready: seated.length > 1 ? groupMatches(seated.map((m) => ({ name: m.display_name, ace: seatAce(m, aces) })), adventures).everyone.length : 0,
    };
  });
  const invites = open.flatMap((g): GroupInvite[] => {
    const ask = asked.find((a) => a.ref === g.invite_code)!, from = faces.get(ask.sender_id), people = members.filter((m) => m.group_id === g.id).length;
    return from ? [{ code: g.invite_code, name: g.name, people, full: people >= MAX_GROUP, from, at: ask.created_at }] : [];
  });
  return { groups, invites };
}

/** Your mates, and whether each is in a group already or has been asked. For a member of that group. */
export async function inviteesFor(admin: SupabaseClient, me: string, group?: { code: string; members: string[] }): Promise<Invitee[]> {
  const circle = await circleOf(admin, me);
  const ids = [...circle.mates].filter((id) => !circle.blocked.has(id));
  const [faces, asked] = await Promise.all([
    facesOf(admin, ids),
    group && ids.length ? admin.from("mate_messages").select("recipient_id").eq("sender_id", me).eq("kind", "group").eq("ref", group.code).limit(200).then(must) : [],
  ]);
  return ids.flatMap((id) => {
    const face = faces.get(id);
    return face ? [{ face, state: group?.members.includes(id) ? "in" as const : asked.some((a) => a.recipient_id === id) ? "asked" as const : "free" as const }] : [];
  }).sort((a, b) => a.face.name.localeCompare(b.face.name));
}

/** Everyone looking for company, soonest first, you included */
export async function companyFor(admin: SupabaseClient, me: string, limit: number): Promise<CompanyPost[]> {
  const [circle, posts] = await Promise.all([
    circleOf(admin, me),
    admin.from("company_posts").select("id, user_id, slug, month, note").gte("month", thisMonth()).order("month").limit(200).then(must),
  ]);
  const shown = posts.filter((p) => p.user_id === me || canAsk(circle, p.user_id)).slice(0, limit);
  const faces = await facesOf(admin, shown.map((p) => p.user_id));
  return shown.flatMap((p) => {
    const who = faces.get(p.user_id), adventure = adventureCard(p.slug);
    return who && adventure ? [{ id: p.id, who, mine: p.user_id === me, mates: circle.mates.has(p.user_id), adventure, month: p.month, note: p.note }] : [];
  });
}

const relationIn = (rows: MateRow[], me: string, id: string) => relationOf(rows.find((r) => r.requester_id === id || r.addressee_id === id), me) as Found["relation"];
const rowsOf = (admin: SupabaseClient, me: string) => admin.from("trail_mates").select("*").or(`requester_id.eq.${me},addressee_id.eq.${me}`).limit(1000).then(must) as unknown as Promise<MateRow[]>;

/** Members by part of a name or username. Only profiles open to mates or members can be found. */
export async function findPeople(admin: SupabaseClient, me: string, text: string): Promise<Found[]> {
  const ids = (must(await admin.rpc("find_people", { p_me: me, p_text: text })) as { id: string }[]).map((r) => r.id);
  if (!ids.length) return [];
  const [faces, rows] = await Promise.all([facesOf(admin, ids), rowsOf(admin, me)]);
  return ids.flatMap((id) => { const face = faces.get(id); return face ? [{ face, relation: relationIn(rows, me, id) }] : []; });
}

/** People in a group with you who aren't your mates yet, and could be asked */
export async function peopleYouKnow(admin: SupabaseClient, me: string): Promise<Found[]> {
  const mine = must(await admin.from("match_group_members").select("group_id").eq("user_id", me).limit(100)).map((r) => r.group_id as string);
  if (!mine.length) return [];
  const [circle, rows, seats, groups] = await Promise.all([
    circleOf(admin, me), rowsOf(admin, me),
    admin.from("match_group_members").select("group_id, user_id").in("group_id", mine).limit(1000).then(must),
    admin.from("match_groups").select("id, name").in("id", mine).then(must),
  ]);
  const known = [...new Map(seats.filter((s) => canAsk(circle, s.user_id) && relationIn(rows, me, s.user_id) === "none").map((s) => [s.user_id as string, s.group_id as string]))].slice(0, 6);
  const faces = await facesOf(admin, known.map(([id]) => id));
  return known.flatMap(([id, g]) => { const face = faces.get(id); return face ? [{ face, relation: "none" as const, group: groups.find((x) => x.id === g)?.name as string | undefined }] : []; });
}

const LOOKED_UP = 40;
/** What you and each mate have in common, by username. Only for mates whose profile is open to you. */
export async function mateExtras(admin: SupabaseClient, me: string): Promise<Record<string, MateExtra>> {
  const circle = await circleOf(admin, me);
  const ids = [...circle.mates].filter((id) => canSee(circle, id)).slice(0, LOOKED_UP);
  if (!ids.length) return {};
  const [names, mine] = await Promise.all([
    admin.from("profiles").select("id, username").in("id", ids).then(must),
    saved(admin, me),
  ]);
  const all = await Promise.all(names.filter((n) => n.username).map(async (n) => {
    const [theirs, user] = await Promise.all([saved(admin, n.id), admin.auth.admin.getUserById(n.id).then((u) => u.data.user)]);
    const ace = shows(circle, n.id, "ace") ? aceOf(user?.user_metadata) : null, done = shows(circle, n.id, "passport") ? theirs.done.filter(isAdventure) : [];
    // Their wishlist only counts here if they show it
    const wish = shows(circle, n.id, "wishlist") ? mine.wishes.find((s) => theirs.wishes.includes(s) && isAdventure(s) && !mine.done.includes(s) && !done.includes(s)) : undefined;
    return [n.username as string, {
      rank: ace ? getTierLabel(Object.values(ace).reduce((a, b) => a + b, 0)) : null,
      done: done.length, both: done.filter((s) => mine.done.includes(s)).length, wish: adventureCard(wish) ?? null,
    }] as const;
  }));
  return Object.fromEntries(all);
}

// ── Done together ──────────────────────────────────────────────────────────────

export interface TogetherTrip { id: string; slug: string; name: string; with: string; handle: string | null }
/** Confirmed shared trips on `owner`'s profile, as the viewer in `circle` may see them */
export async function togetherOf(admin: SupabaseClient, owner: string, circle: Circle): Promise<TogetherTrip[]> {
  const rows = must(await admin.from("done_together").select("id, asker_id, other_id, slug").eq("status", "confirmed").or(`asker_id.eq.${owner},other_id.eq.${owner}`).order("confirmed_at", { ascending: false }).limit(50));
  const withId = (r: { asker_id: string; other_id: string }) => (r.asker_id === owner ? r.other_id : r.asker_id);
  const faces = await facesOf(admin, rows.map(withId));
  return rows.flatMap((r) => {
    const adventure = bySlug.get(r.slug), id = withId(r), face = faces.get(id);
    if (!adventure || circle.blocked.has(id)) return [];
    const known = !!face && (id === circle.me || (canSee(circle, id) && shows(circle, id, "together")));
    return [{ id: r.id, slug: r.slug, name: adventure.name, with: id === circle.me ? "you" : known ? face.name : "a Trail Mate", handle: known && id !== circle.me ? face.username : null }];
  });
}

// ── The Campfire ───────────────────────────────────────────────────────────────

const PEOPLE = 150, EACH = 30, FEED = 40;

type Moment = { id: string; user_id: string; slug: string; together_id: string | null; created_at: string };
/** Whose trips `me` sees at the Campfire: their own, and their mates' while those profiles are open to them */
const around = (c: Circle, id: string) => id === c.me || (c.mates.has(id) && canSee(c, id));

/** A trip at the Campfire, if `me` may see it: whose it is, and everyone in it */
export async function momentFor(admin: SupabaseClient, me: string, id: string): Promise<{ slug: string; owners: string[]; circle: Circle } | null> {
  const [m, circle] = await Promise.all([admin.from("trail_moments").select("user_id, slug, done_together(asker_id, other_id)").eq("id", id).maybeSingle(), circleOf(admin, me)]);
  if (m.error) throw m.error;
  if (!m.data) return null;
  const pair = m.data.done_together as unknown as { asker_id: string; other_id: string } | null;
  const owners = pair ? [pair.asker_id, pair.other_id] : [m.data.user_id as string];
  // Shown to the mates of either of them, but never across a block
  return owners.some((o) => around(circle, o) && shows(circle, o, pair ? "together" : "passport")) && !owners.some((o) => circle.blocked.has(o)) ? { slug: m.data.slug, owners, circle } : null;
}

/** What you and your mates have been up to, newest first. Mates only: an open profile alone doesn't put someone here. */
export async function campfire(admin: SupabaseClient, me: string, before?: string): Promise<CampfirePage> {
  const circle = await circleOf(admin, me);
  const ids = [me, ...circle.mates].filter((id) => around(circle, id)).slice(0, PEOPLE), here = new Set(ids);
  const older = <Q extends { lt: (c: string, v: string) => Q }>(q: Q) => (before ? q.lt("created_at", before) : q);
  const from = (table: string, fields: string) => older(admin.from(table).select(fields).in("user_id", ids)).order("created_at", { ascending: false }).limit(EACH);
  // A shared trip is saved under whoever asked. Your mate may be the other one.
  const joined = must(await admin.from("done_together").select("id, asker_id").in("other_id", ids).eq("status", "confirmed").order("confirmed_at", { ascending: false }).limit(300)).filter((t) => !here.has(t.asker_id)).map((t) => t.id as string);
  const [own, others, photos, reviews, stories, company] = await Promise.all([
    from("trail_moments", "id, user_id, slug, together_id, created_at").then(must) as unknown as Promise<Moment[]>,
    joined.length ? older(admin.from("trail_moments").select("id, user_id, slug, together_id, created_at").in("together_id", joined)).order("created_at", { ascending: false }).limit(EACH).then(must) as unknown as Promise<Moment[]> : [],
    from("adventure_photos", "*").then(must) as unknown as Promise<PhotoRow[]>,
    from("reviews", "id, user_id, adventure_slug, rating, body, created_at").then(must) as unknown as Promise<{ id: string; user_id: string; adventure_slug: string; rating: number; body: string; created_at: string }[]>,
    older(admin.from("stories").select("slug, title, excerpt, hero_image, submitted_by, created_at").in("submitted_by", ids).eq("status", "published")).order("created_at", { ascending: false }).limit(EACH).then(must),
    from("company_posts", "id, user_id, slug, month, note, created_at").gte("month", thisMonth()).then(must) as unknown as Promise<{ id: string; user_id: string; slug: string; month: string; note: string; created_at: string }[]>,
  ]);

  const moments = [...own, ...others];
  // Older things may be waiting behind any list that came back full, so this page stops where the
  // first of those runs out
  const cut = [own, others, photos, reviews, stories, company].filter((l) => l.length === EACH).map((l) => l[EACH - 1].created_at as string).sort().at(-1) ?? "";

  const shared = moments.flatMap((m) => m.together_id ?? []);
  const together = new Map((shared.length ? must(await admin.from("done_together").select("id, asker_id, other_id").in("id", shared)) : []).map((t) => [t.id as string, t]));
  const albums = groupPhotos(photos);
  const single = albums.filter((g) => g.length === 1).map((g) => g[0].id);
  const partner = (m: { user_id: string; together_id: string | null }) => { const t = m.together_id ? together.get(m.together_id) : null; return t ? (t.asker_id === m.user_id ? t.other_id : t.asker_id) as string : null; };
  const [kudos, notes, photoLikes, reviewLikes, faces] = await Promise.all([
    moments.length ? admin.from("kudos").select("moment_id, user_id").in("moment_id", moments.map((m) => m.id)).limit(5000).then(must) : [],
    moments.length ? admin.from("community_comments").select("moment_id, user_id").in("moment_id", moments.map((m) => m.id)).limit(5000).then(must) : [],
    communityCounts(admin, "photo", single, me),
    communityCounts(admin, "review", reviews.map((r) => r.id), me),
    facesOf(admin, [...moments.flatMap((m) => [m.user_id, partner(m) ?? m.user_id]), ...photos.map((p) => p.user_id), ...reviews.map((r) => r.user_id), ...stories.map((s) => s.submitted_by), ...company.map((c) => c.user_id)]),
  ]);

  const items: CampfireItem[] = [];
  const add = (id: string, x: Omit<CampfireItem, "who" | "mine">) => { const who = faces.get(id); if (who) items.push({ who, mine: id === me, ...x }); };
  // A trip done together says more than the same trip on its own
  const pairs = new Set(moments.flatMap((m) => { const p = partner(m); return p ? [m.user_id, p].filter((id) => shows(circle, id, "together")).map((id) => `${id} ${m.slug}`) : []; }));
  for (const m of moments) {
    const adventure = adventureCard(m.slug), other = partner(m);
    if (!adventure || (!other && pairs.has(`${m.user_id} ${m.slug}`)) || [m.user_id, other].some((x) => x && circle.blocked.has(x))) continue;
    // Told from the side of the one you know, if it's on their profile
    const who = [m.user_id, other].find((x) => x && here.has(x) && shows(circle, x, other ? "together" : "passport"));
    if (!who) continue;
    const p = other && (who === other ? m.user_id : other);
    const given = kudos.filter((k) => k.moment_id === m.id), known = p && canSee(circle, p) && shows(circle, p, "together") ? faces.get(p) : undefined;
    const ours = m.user_id === me || other === me;
    add(who, {
      id: m.id, kind: p ? "together" : "trip", at: m.created_at, adventure, href: `/experiences/${m.slug}`,
      ...(p ? { with: { name: p === me ? "you" : known?.name ?? "a Trail Mate", username: p === me ? null : known?.username ?? null } } : {}),
      cheers: { target: ours ? "" : m.id, count: given.length, on: given.some((k) => k.user_id === me) },
      comments: notes.filter((n) => n.moment_id === m.id && !circle.blocked.has(n.user_id)).length,
    });
  }
  for (const g of albums) {
    const adventure = adventureCard(g[0].slug), c = g.length === 1 ? photoLikes.get(g[0].id) : undefined;
    if (adventure && shows(circle, g[0].user_id, "photos")) add(g[0].user_id, { id: g[0].id, kind: "photo", at: g[0].created_at, adventure, text: g.length === 1 ? g[0].caption : undefined, images: g.map((x) => x.url), href: `/experiences/${g[0].slug}#community`, ...(c ? { cheers: { target: g[0].user_id === me ? "" : g[0].id, count: c.likes, on: c.liked }, comments: c.comments } : {}) });
  }
  for (const r of reviews) {
    const adventure = adventureCard(r.adventure_slug), c = reviewLikes.get(r.id);
    if (adventure && shows(circle, r.user_id, "reviews")) add(r.user_id, { id: r.id, kind: "review", at: r.created_at, adventure, text: r.body, rating: r.rating, href: `/experiences/${r.adventure_slug}#community`, ...(c ? { cheers: { target: r.user_id === me ? "" : r.id, count: c.likes, on: c.liked }, comments: c.comments } : {}) });
  }
  for (const s of stories) if (shows(circle, s.submitted_by, "stories")) add(s.submitted_by, { id: s.slug, kind: "story", at: s.created_at, title: s.title, text: s.excerpt, images: s.hero_image ? [s.hero_image] : [], href: `/stories/${s.slug}` });
  for (const c of company) { const adventure = adventureCard(c.slug); if (adventure) add(c.user_id, { id: c.id, kind: "company", at: c.created_at, adventure, text: c.note, month: c.month, href: `/experiences/${c.slug}#company` }); }
  const shown = items.filter((i) => i.at >= cut).sort((a, b) => b.at.localeCompare(a.at)), page = shown.slice(0, FEED);
  return { items: page, next: shown.length > FEED ? page[FEED - 1].at : cut || null };
}

// ── On an adventure's page ─────────────────────────────────────────────────────

export interface TrailPerson { face: Face; mates: boolean; id?: string; month?: string; note?: string }
export interface TrailPeople {
  me: { open: boolean; adult: boolean; done: boolean; asking: boolean; post: { month: string; note: string } | null };
  guides: TrailPerson[];
  company: TrailPerson[];
}
export async function trailPeople(admin: SupabaseClient, me: string, slug: string): Promise<Omit<TrailPeople, "me"> & { me: Omit<TrailPeople["me"], "adult" | "done"> }> {
  const [circle, asks, posts] = await Promise.all([
    circleOf(admin, me),
    admin.from("ask_me").select("user_id").eq("slug", slug).order("created_at", { ascending: false }).limit(100).then(must),
    admin.from("company_posts").select("id, user_id, month, note").eq("slug", slug).gte("month", thisMonth()).order("month").limit(100).then(must),
  ]);
  const guides = asks.filter((a) => canAsk(circle, a.user_id)), company = posts.filter((p) => canAsk(circle, p.user_id));
  const faces = await facesOf(admin, [...guides, ...company].map((x) => x.user_id));
  const mine = posts.find((p) => p.user_id === me);
  const person = (id: string, more: Partial<TrailPerson> = {}): TrailPerson[] => { const face = faces.get(id); return face ? [{ face, mates: circle.mates.has(id), ...more }] : []; };
  return {
    me: { open: circle.open.has(me), asking: asks.some((a) => a.user_id === me), post: mine ? { month: mine.month, note: mine.note } : null },
    guides: guides.flatMap((a) => person(a.user_id)),
    company: company.flatMap((p) => person(p.user_id, { id: p.id, month: p.month, note: p.note })),
  };
}
