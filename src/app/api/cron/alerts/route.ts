import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { adventures } from "@/lib/data";
import { prefsOf } from "@/lib/apiUser";
import { searchMatches, wishlistNews, type AlertState } from "@/lib/alerts";
import { sendAlertDigest, type AlertItem } from "@/lib/email";
import { EMAIL_ALERTS, MATE_EMAILS, TRIP_ALERTS } from "@/lib/features";
import { isRoundUpTime } from "@/lib/mates";
import { emailWaitingNews } from "@/lib/newsServer";
import { rateLimitShared } from "@/lib/rateLimit";
import { offersFor, snapshot, tripNews, type Snapshot } from "@/lib/tripAlerts";
import { todayInIndia } from "@/lib/operatorPages";
import { shortDate } from "@/lib/operatorCompare";
import { SITE_URL } from "@/lib/site";

// The daily alerts job (vercel.json, after the morning operator refresh). It sends members the news
// that couldn't be emailed when it happened (lib/newsServer), then the digests. Switches in
// src/lib/features.ts decide what those cover: EMAIL_ALERTS for
// wishlist news (season about to open, price drop) and new matches for saved map searches, and
// TRIP_ALERTS for trips people asked to hear about. The digests need CRON_SECRET, and send one
// email per person, only when there's something new.

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bySlug = new Map(adventures.map((a) => [a.slug, a]));
// Wishlists are stored as <user id>.json in the "wishlists" bucket (trip logs share it as triplog-<id>.json)
const WISHLIST_FILE = /^([0-9a-f-]{36})\.json$/;

type Digest = { trips: AlertItem[]; wishlist: AlertItem[]; searches: { name: string; link: string; items: AlertItem[] }[] };

export async function GET(req: NextRequest) {
  // Likes, comments and other news nobody has been told about yet. This part needs no secret: it
  // runs once a day, only in the morning, sends members nothing they weren't due, and says nothing back.
  if (MATE_EMAILS && isRoundUpTime(new Date()) && (await rateLimitShared("news-round-up", 1, 20 * 3600_000)).allowed) await emailWaitingNews(createAdminClient());
  if (!EMAIL_ALERTS && !TRIP_ALERTS) return NextResponse.json({ ok: true });
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const digests = new Map<string, Digest>();
  const digestFor = (id: string) => digests.get(id) ?? digests.set(id, { trips: [], wishlist: [], searches: [] }).get(id)!;
  const users = new Map<string, User | null>();
  const userFor = async (id: string) => {
    if (!users.has(id)) users.set(id, (await admin.auth.admin.getUserById(id)).data.user ?? null);
    return users.get(id)!;
  };

  // ── Watched trips ──
  const tripsChecked = TRIP_ALERTS ? await checkTrips(admin, (id, item) => digestFor(id).trips.push(item)) : 0;

  // ── Wishlists ──
  let wishlistsChecked = 0;
  for (const userId of EMAIL_ALERTS ? await wishlistOwners(admin) : []) {
    const user = await userFor(userId);
    if (!user || !prefsOf(user).wishlistAlerts) continue;
    const slugs = await readWishlist(admin, userId);
    if (!slugs.length) continue;
    wishlistsChecked++;

    const { data: rows } = await admin.from("wishlist_alert_state").select("slug, last_price, season_alerted").eq("user_id", userId);
    const prev = new Map((rows ?? []).map((r) => [r.slug as string, r as AlertState]));
    const updates = [];
    for (const slug of slugs) {
      const a = bySlug.get(slug);
      if (!a) continue;
      const { line, next } = wishlistNews(a, prev.get(slug) ?? null);
      if (line) digestFor(userId).wishlist.push({ name: a.name, slug, line });
      updates.push({ user_id: userId, slug, ...next, updated_at: new Date().toISOString() });
    }
    if (updates.length) await admin.from("wishlist_alert_state").upsert(updates);
  }

  // ── Saved map searches ──
  const { data: searches } = EMAIL_ALERTS ? await admin.from("saved_searches").select("id, user_id, name, query, seen_slugs").eq("alerts", true) : { data: [] };
  for (const s of searches ?? []) {
    const matches = searchMatches(s.query);
    const seen = new Set<string>(s.seen_slugs ?? []);
    const fresh = matches.filter((a) => !seen.has(a.slug));
    if (!fresh.length) continue;
    digestFor(s.user_id).searches.push({
      name: s.name,
      link: `${SITE_URL}/map?${s.query}`,
      items: fresh.map((a) => ({ name: a.name, slug: a.slug, line: `${a.type} · ${a.state}` })),
    });
    await admin.from("saved_searches")
      .update({ seen_slugs: [...new Set([...seen, ...matches.map((a) => a.slug)])], last_alerted_at: new Date().toISOString() })
      .eq("id", s.id);
  }

  // ── One email per person ──
  let sent = 0, failed = 0;
  for (const [userId, d] of digests) {
    if (!d.trips.length && !d.wishlist.length && !d.searches.length) continue;
    const user = await userFor(userId);
    if (!user?.email) continue;
    const name = String(user.user_metadata?.full_name ?? "").trim().split(/\s+/)[0] || user.user_metadata?.username || "explorer";
    const res = await sendAlertDigest(user.email, name, d.wishlist, d.searches, d.trips);
    if ("error" in res) failed++; else sent++;
  }

  return NextResponse.json({ tripsChecked, wishlistsChecked, searchesChecked: searches?.length ?? 0, sent, failed });
}

/** Compares every watched trip with what it looked like last time, and forgets dates gone by */
async function checkTrips(admin: SupabaseClient, tell: (userId: string, item: AlertItem) => void): Promise<number> {
  const today = todayInIndia();
  await admin.from("trip_watches").delete().lte("start_date", today);
  let checked = 0, after = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data } = await admin.from("trip_watches").select("id, user_id, slug, start_date, seen").gt("id", after).order("id").limit(500);
    if (!data?.length) return checked;
    for (const w of data) {
      after = w.id;
      checked++;
      const a = bySlug.get(w.slug), offers = offersFor(w.slug);
      // No offers at all is more likely our data than every operator stopping at once
      if (!a || !Object.keys(offers).length) continue;
      const next = snapshot(offers, today, w.start_date);
      const news = tripNews(w.seen as Snapshot, next, w.start_date);
      // Saved before the email goes: a failed save must not mean the same email every day
      const { error } = await admin.from("trip_watches").update({ seen: next }).eq("id", w.id);
      if (news.length && !error) tell(w.user_id, { name: w.start_date ? `${a.name}, ${shortDate(w.start_date)}` : a.name, slug: w.slug, line: news.join("; ") });
    }
    if (data.length < 500) return checked;
  }
}

async function wishlistOwners(admin: SupabaseClient): Promise<string[]> {
  const ids: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from("wishlists").list("", { limit: 1000, offset });
    if (error || !data?.length) break;
    for (const f of data) {
      const m = WISHLIST_FILE.exec(f.name);
      if (m) ids.push(m[1]);
    }
    if (data.length < 1000) break;
  }
  return ids;
}

async function readWishlist(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data } = await admin.storage.from("wishlists").download(`${userId}.json`);
  if (!data) return [];
  try { return JSON.parse(await data.text()) as string[]; } catch { return []; }
}
