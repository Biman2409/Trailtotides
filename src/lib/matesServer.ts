// Reading chats, news, the Campfire and who's up for company. As in peopleServer, everything one
// person sees about another passes the privacy setting and blocks here.
import type { SupabaseClient } from "@supabase/supabase-js";
import { adventures } from "@/lib/data";
import { accountByUsername, blockedBetween, faceOf, isBanned, mateRow, waitingRequests } from "@/lib/peopleServer";
import { communityCounts, type PhotoRow } from "@/lib/photosServer";
import { personHref, type Visibility } from "@/lib/people";
import {
  chatHref, groupPhotos, preview, thisMonth,
  type AdventureCard, type CampfireItem, type ChatMessage, type ChatSummary, type ChatThread, type Face, type NewsItem, type NewsKind,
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
export interface Circle { me: string; mates: Set<string>; blocked: Set<string>; open: Map<string, Visibility> }
export async function circleOf(admin: SupabaseClient, me: string): Promise<Circle> {
  const [mates, blocks, open] = await Promise.all([
    admin.from("trail_mates").select("requester_id, addressee_id").eq("status", "accepted").or(`requester_id.eq.${me},addressee_id.eq.${me}`).limit(1000),
    admin.from("member_blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`).limit(1000),
    admin.from("member_privacy").select("user_id, visibility").neq("visibility", "private").order("updated_at", { ascending: false }).limit(1000),
  ]);
  return {
    me,
    mates: new Set(must(mates).map((r) => (r.requester_id === me ? r.addressee_id : r.requester_id) as string)),
    blocked: new Set(must(blocks).map((r) => (r.blocker_id === me ? r.blocked_id : r.blocker_id) as string)),
    open: new Map(must(open).map((r) => [r.user_id as string, r.visibility as Visibility])),
  };
}

/** May see this person's whole profile, and so what they do */
export function canSee(c: Circle, id: string): boolean {
  if (id === c.me) return true;
  if (c.blocked.has(id)) return false;
  const v = c.open.get(id);
  return v === "public" || (v === "mates" && c.mates.has(id));
}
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

export interface MateCounts { requests: number; chats: number; news: number }
export async function mateCounts(admin: SupabaseClient, me: string): Promise<MateCounts> {
  const unread = (table: string, column: string) => admin.from(table).select("id", { count: "exact", head: true }).eq(column, me).is("read_at", null).then((r) => r.count ?? 0);
  const [requests, chats, news] = await Promise.all([waitingRequests(admin, me), unread("mate_messages", "recipient_id"), unread("notifications", "user_id")]);
  return { requests, chats, news };
}

/** Tells someone something happened. Never stops the thing itself, and never crosses a block. */
export async function notify(admin: SupabaseClient, n: { user: string; actor: string; kind: NewsKind; ref: string; slug?: string | null }) {
  if (n.user === n.actor) return;
  try {
    if (await blockedBetween(admin, n.user, n.actor)) return;
    const { error } = await admin.from("notifications")
      .upsert({ user_id: n.user, actor_id: n.actor, kind: n.kind, ref: n.ref, slug: n.slug ?? null }, { onConflict: "user_id,actor_id,kind,ref", ignoreDuplicates: true });
    if (error) throw error;
  } catch (e) { console.error("notification not saved:", e); }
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
  const [faces, pending] = await Promise.all([
    facesOf(admin, shown.map((r) => r.actor_id)),
    asks.length ? admin.from("done_together").select("id").in("id", asks).eq("status", "pending").then(must) : [],
  ]);
  const waiting = new Set(pending.map((p) => p.id as string));
  return shown.flatMap((r): NewsItem[] => {
    const kind = r.kind as NewsKind, face = faces.get(r.actor_id);
    if (!face) return [];
    // Likes don't say whose they are anywhere else on the site, so they don't here. Comments carry
    // a username in public; the full name is only for those who may see the profile.
    const like = kind.endsWith("_like"), seen = canSee(circle, r.actor_id) || circle.mates.has(r.actor_id);
    if (kind === "together_ask" && !waiting.has(r.ref)) return [];
    const profile = canSee(circle, r.actor_id) ? personHref(face.username) : "/trail-mates";
    return [{
      id: r.id, kind, at: r.created_at, fresh: !r.read_at,
      who: like ? "Someone" : seen ? face.name : kind.endsWith("_comment") ? `@${face.username}` : "Someone",
      face: !like && seen ? face : null,
      adventure: bySlug.get(r.slug)?.name ?? null,
      href: kind === "accepted" ? chatHref(face.username) : kind === "kudos" ? "/trail-mates/campfire" : kind.startsWith("together") ? profile : `/experiences/${r.slug}#community`,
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

const SHOWN = 200;
/** A chat with someone, or null when there isn't one to see: not mates and never were, or blocked */
export async function chatWith(admin: SupabaseClient, me: string, username: string): Promise<(ChatThread & { otherId: string }) | null> {
  const account = await accountByUsername(admin, username);
  if (!account || account.id === me) return null;
  const id = account.id;
  const [row, blocked, privacy, msgs, faces] = await Promise.all([
    mateRow(admin, me, id), blockedBetween(admin, me, id),
    admin.from("member_privacy").select("visibility").eq("user_id", id).maybeSingle(),
    admin.from("mate_messages").select("*").in("sender_id", [me, id]).in("recipient_id", [me, id]).order("created_at", { ascending: false }).limit(SHOWN).then(must),
    facesOf(admin, [id]),
  ]);
  const mates = row?.status === "accepted", other = faces.get(id);
  if (blocked || !other || (!mates && !msgs.length)) return null;

  const codes = msgs.filter((m) => m.kind === "group").map((m) => m.ref as string);
  const groups = codes.length ? must(await admin.from("match_groups").select("name, invite_code, match_group_members(count)").in("invite_code", codes)) : [];
  const group = new Map(groups.map((g) => [g.invite_code as string, { code: g.invite_code as string, name: g.name as string, people: (g.match_group_members as { count: number }[])[0]?.count ?? 0 }]));
  const v = privacy.data?.visibility as Visibility | undefined;
  return {
    otherId: id, other, mates, open: v === "public" || (v === "mates" && mates),
    messages: msgs.reverse().map((m): ChatMessage => ({
      id: m.id, mine: m.sender_id === me, kind: m.kind, body: m.body, at: m.created_at,
      ...(m.kind === "adventure" ? { adventure: adventureCard(m.ref) } : {}),
      ...(m.kind === "group" ? { group: group.get(m.ref) ?? null } : {}),
    })),
  };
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
    const known = !!face && (id === circle.me || canSee(circle, id));
    return [{ id: r.id, slug: r.slug, name: adventure.name, with: id === circle.me ? "you" : known ? face.name : "a Trail Mate", handle: known && id !== circle.me ? face.username : null }];
  });
}

// ── The Campfire ───────────────────────────────────────────────────────────────

const PEOPLE = 150, EACH = 30, FEED = 40;

/** What mates (or everyone with an open profile) have been up to, newest first */
export async function campfire(admin: SupabaseClient, me: string, scope: "mates" | "everyone"): Promise<CampfireItem[]> {
  const circle = await circleOf(admin, me);
  const people = (scope === "mates" ? [me, ...circle.mates] : [me, ...circle.open.keys()]).filter((id) => canSee(circle, id));
  const ids = [...new Set(people)].slice(0, PEOPLE);
  const from = (table: string, fields: string) => admin.from(table).select(fields).in("user_id", ids).order("created_at", { ascending: false }).limit(EACH);
  const [moments, photos, reviews, stories, company] = await Promise.all([
    from("trail_moments", "id, user_id, slug, together_id, created_at").then(must) as unknown as Promise<{ id: string; user_id: string; slug: string; together_id: string | null; created_at: string }[]>,
    from("adventure_photos", "*").then(must) as unknown as Promise<PhotoRow[]>,
    from("reviews", "id, user_id, adventure_slug, rating, body, created_at").then(must) as unknown as Promise<{ id: string; user_id: string; adventure_slug: string; rating: number; body: string; created_at: string }[]>,
    admin.from("stories").select("slug, title, excerpt, hero_image, submitted_by, created_at").in("submitted_by", ids).eq("status", "published").order("created_at", { ascending: false }).limit(EACH).then(must),
    from("company_posts", "id, user_id, slug, month, note, created_at").gte("month", thisMonth()).then(must) as unknown as Promise<{ id: string; user_id: string; slug: string; month: string; note: string; created_at: string }[]>,
  ]);

  const shared = moments.flatMap((m) => m.together_id ?? []);
  const together = new Map((shared.length ? must(await admin.from("done_together").select("id, asker_id, other_id").in("id", shared)) : []).map((t) => [t.id as string, t]));
  const albums = groupPhotos(photos);
  const single = albums.filter((g) => g.length === 1).map((g) => g[0].id);
  const partner = (m: { user_id: string; together_id: string | null }) => { const t = m.together_id ? together.get(m.together_id) : null; return t ? (t.asker_id === m.user_id ? t.other_id : t.asker_id) as string : null; };
  const [kudos, photoLikes, reviewLikes, faces] = await Promise.all([
    moments.length ? admin.from("kudos").select("moment_id, user_id").in("moment_id", moments.map((m) => m.id)).limit(5000).then(must) : [],
    communityCounts(admin, "photo", single, me),
    communityCounts(admin, "review", reviews.map((r) => r.id), me),
    facesOf(admin, [...moments.flatMap((m) => [m.user_id, partner(m) ?? m.user_id]), ...photos.map((p) => p.user_id), ...reviews.map((r) => r.user_id), ...stories.map((s) => s.submitted_by), ...company.map((c) => c.user_id)]),
  ]);

  const items: CampfireItem[] = [];
  const add = (id: string, x: Omit<CampfireItem, "who" | "mine">) => { const who = faces.get(id); if (who) items.push({ who, mine: id === me, ...x }); };
  // A trip done together says more than the same trip on its own
  const pairs = new Set(moments.flatMap((m) => { const p = partner(m); return p ? [`${m.user_id} ${m.slug}`, `${p} ${m.slug}`] : []; }));
  for (const m of moments) {
    const adventure = adventureCard(m.slug), p = partner(m);
    if (!adventure || (!p && pairs.has(`${m.user_id} ${m.slug}`)) || (p && circle.blocked.has(p))) continue;
    const given = kudos.filter((k) => k.moment_id === m.id), known = p && canSee(circle, p) ? faces.get(p) : undefined;
    const ours = m.user_id === me || p === me;
    add(m.user_id, {
      id: m.id, kind: p ? "together" : "trip", at: m.created_at, adventure, href: `/experiences/${m.slug}`,
      ...(p ? { with: { name: p === me ? "you" : known?.name ?? "a Trail Mate", username: p === me ? null : known?.username ?? null } } : {}),
      cheers: { target: ours ? "" : m.id, count: given.length, on: given.some((k) => k.user_id === me) },
    });
  }
  for (const g of albums) {
    const adventure = adventureCard(g[0].slug), c = g.length === 1 ? photoLikes.get(g[0].id) : undefined;
    if (adventure) add(g[0].user_id, { id: g[0].id, kind: "photo", at: g[0].created_at, adventure, text: g.length === 1 ? g[0].caption : undefined, images: g.map((x) => x.url), href: `/experiences/${g[0].slug}#community`, ...(c ? { cheers: { target: g[0].user_id === me ? "" : g[0].id, count: c.likes, on: c.liked } } : {}) });
  }
  for (const r of reviews) {
    const adventure = adventureCard(r.adventure_slug), c = reviewLikes.get(r.id);
    if (adventure) add(r.user_id, { id: r.id, kind: "review", at: r.created_at, adventure, text: r.body, rating: r.rating, href: `/experiences/${r.adventure_slug}#community`, ...(c ? { cheers: { target: r.user_id === me ? "" : r.id, count: c.likes, on: c.liked } } : {}) });
  }
  for (const s of stories) add(s.submitted_by, { id: s.slug, kind: "story", at: s.created_at, title: s.title, text: s.excerpt, images: s.hero_image ? [s.hero_image] : [], href: `/stories/${s.slug}` });
  for (const c of company) { const adventure = adventureCard(c.slug); if (adventure) add(c.user_id, { id: c.id, kind: "company", at: c.created_at, adventure, text: c.note, month: c.month, href: `/experiences/${c.slug}#company` }); }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, FEED);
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
