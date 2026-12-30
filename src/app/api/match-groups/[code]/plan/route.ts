import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { isAdventure } from "@/lib/matesServer";
import { tellGroup } from "@/lib/newsServer";
import { MAX_MESSAGE } from "@/lib/mates";
import { SAY } from "@/lib/messages";
import { ADULTS_ONLY, isAdult } from "@/lib/people";
import { confirmAdult } from "@/lib/peopleServer";
import { rateLimitShared } from "@/lib/rateLimit";
import { MAX_DATES, MAX_ITEM, MAX_ITEMS, offerable } from "@/lib/trips";
import { groupChat, planFor } from "@/lib/tripsServer";
import { todayHere } from "@/lib/userLists";
import { badCode, groupIdFor, readJson, requireUser } from "../../shared";

// A group's trip: days to choose from, the one it settles on, packing and chat. Members only.
// These tables are closed to browsers, so everything goes through here.

type Ctx = { params: Promise<{ code: string }> };
type Admin = ReturnType<typeof createAdminClient>;
const GONE = "That's been taken off already.";

const id = z.uuid(), on = z.boolean();
const change = z.discriminatedUnion("do", [
  z.object({ do: z.literal("offer"), day: z.string() }),
  z.object({ do: z.literal("can"), id, on }),
  z.object({ do: z.literal("undate"), id }),
  z.object({ do: z.literal("settle"), slug: z.string().refine(isAdventure), day: z.string() }),
  z.object({ do: z.literal("unsettle") }),
  z.object({ do: z.literal("pack"), items: z.array(z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(1).max(MAX_ITEM))).min(1).max(MAX_ITEMS) }),
  z.object({ do: z.literal("take"), id, on }),
  z.object({ do: z.literal("packed"), id, on }),
  z.object({ do: z.literal("unpack"), id }),
  z.object({ do: z.literal("say"), body: z.string().trim().min(1).max(MAX_MESSAGE) }),
  z.object({ do: z.literal("unsay"), id }),
  z.object({ do: z.literal("adult") }),
  z.object({ do: z.literal("seen") }),
]);

async function setup(code: string) {
  const invalid = badCode(code);
  if (invalid) return { error: invalid } as const;
  const auth = await requireUser();
  if ("error" in auth) return { error: auth.error } as const;
  // Found only by its members (RLS)
  const group = await groupIdFor(auth.supabase, code);
  const admin = createAdminClient();
  // Everything after this reads with full access, so membership is checked here too, not only by RLS
  const { data: seat } = group ? await admin.from("match_group_members").select("user_id").eq("group_id", group.id).eq("user_id", auth.user.id).maybeSingle() : { data: null };
  if (!group || !seat) return { error: NextResponse.json({ error: "You're not in this group any more." }, { status: 404 }) } as const;
  return { user: auth.user, group, admin } as const;
}

const failed = (e: unknown) => { console.error("group plan:", e); return NextResponse.json({ error: SAY.oops }, { status: 500 }); };

// GET — the plan. ?before=<time> gives the chat messages before that instead.
export async function GET(req: NextRequest, { params }: Ctx) {
  const s = await setup((await params).code);
  if ("error" in s) return s.error;
  try {
    const before = req.nextUrl.searchParams.get("before");
    if (before === null) return NextResponse.json({ plan: await planFor(s.admin, s.user, s.group.id) });
    if (!z.iso.datetime({ offset: true }).safeParse(before).success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
    return NextResponse.json(isAdult(s.user) ? await groupChat(s.admin, s.group.id, before) : { messages: [], more: false });
  } catch (e) { return failed(e); }
}

// POST { do, ... } — one change, answered with the plan as it is afterwards
export async function POST(req: NextRequest, { params }: Ctx) {
  const s = await setup((await params).code);
  if ("error" in s) return s.error;
  const parsed = change.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  try {
    const talking = parsed.data.do === "say";
    const { allowed } = talking ? await rateLimitShared(`group-say:${s.user.id}`, 60, 5 * 60_000) : parsed.data.do === "seen" ? { allowed: true } : await rateLimitShared(`group-plan:${s.user.id}`, 150, 10 * 60_000);
    if (!allowed) return NextResponse.json({ error: talking ? "That's a lot of messages. Give it a few minutes, then carry on." : "That's a lot of changes at once. Give it a few minutes." }, { status: 429 });
    const problem = await apply(s.admin, s.user, s.group, parsed.data);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    // The 18+ answer lands on the account, not on the copy this request came with
    const user = parsed.data.do === "adult" ? { ...s.user, app_metadata: { ...s.user.app_metadata, adult_confirmed_at: new Date().toISOString() } } : s.user;
    return NextResponse.json(parsed.data.do === "seen" ? { ok: true } : { plan: await planFor(s.admin, user, s.group.id) });
  } catch (e) { return failed(e); }
}

/** Makes the change, or says why not */
async function apply(admin: Admin, user: User, group: { id: string; owner_id: string }, c: z.infer<typeof change>): Promise<string | null> {
  const me = user.id, g = group.id, runs = group.owner_id === me, now = new Date().toISOString();
  const ok = ({ error }: { error: { message: string } | null }) => { if (error) throw error; return null; };
  /** One of this group's own rows, or null */
  const own = async (table: string, rowId: string, fields: string) => {
    const { data, error } = await admin.from(table).select(fields).eq("id", rowId).eq("group_id", g).maybeSingle();
    if (error) throw error;
    return data as unknown as Record<string, string | null> | null;
  };
  switch (c.do) {
    case "offer": {
      if (!offerable(c.day, todayHere())) return "Pick a day from today on, within the next two years.";
      const { data: days, error } = await admin.from("group_dates").select("id, day").eq("group_id", g).gte("day", todayHere());
      if (error) throw error;
      let row = days.find((d) => d.day === c.day)?.id as string | undefined;
      if (!row) {
        if (days.length >= MAX_DATES) return `There are ${MAX_DATES} days to choose from already. Take one off first.`;
        const { data, error: e } = await admin.from("group_dates").upsert({ group_id: g, day: c.day, added_by: me }, { onConflict: "group_id,day" }).select("id").single();
        if (e) throw e;
        row = data.id as string;
      }
      return ok(await admin.from("group_date_votes").upsert({ date_id: row, user_id: me }, { onConflict: "date_id,user_id", ignoreDuplicates: true }));
    }
    case "can":
      if (!(await own("group_dates", c.id, "id"))) return GONE;
      return ok(c.on ? await admin.from("group_date_votes").upsert({ date_id: c.id, user_id: me }, { onConflict: "date_id,user_id", ignoreDuplicates: true })
        : await admin.from("group_date_votes").delete().eq("date_id", c.id).eq("user_id", me));
    case "undate": {
      const row = await own("group_dates", c.id, "added_by");
      if (row && !runs && row.added_by !== me) return "Only whoever added it, or runs the group, can take it off.";
      return ok(await admin.from("group_dates").delete().eq("id", c.id).eq("group_id", g));
    }
    case "settle": {
      if (!runs) return "Only whoever runs the group can set the trip.";
      if (!offerable(c.day, todayHere())) return "Pick a day from today on, within the next two years.";
      ok(await admin.from("match_groups").update({ trip_slug: c.slug, trip_start: c.day }).eq("id", g));
      await tellGroup(admin, g, { actor: me, kind: "group_trip", slug: c.slug });
      return null;
    }
    case "unsettle":
      if (!runs) return "Only whoever runs the group can change the trip.";
      return ok(await admin.from("match_groups").update({ trip_slug: null, trip_start: null }).eq("id", g));
    case "pack": {
      const { data: have, error } = await admin.from("group_packing").select("item").eq("group_id", g);
      if (error) throw error;
      const fresh = [...new Map(c.items.map((i) => [i.toLowerCase(), i])).entries()].filter(([k]) => !have.some((h) => h.item.toLowerCase() === k)).map(([, i]) => i);
      if (!fresh.length) return "That's on the list already.";
      if (have.length + fresh.length > MAX_ITEMS) return `The list holds ${MAX_ITEMS} things. Someone still has to carry them.`;
      return ok(await admin.from("group_packing").insert(fresh.map((item) => ({ group_id: g, item, added_by: me }))));
    }
    case "take": {
      const row = await own("group_packing", c.id, "taker_id");
      if (!row) return GONE;
      if (c.on) {
        // Someone who has left the group isn't bringing it any more
        const { data: seat } = row.taker_id ? await admin.from("match_group_members").select("user_id").eq("group_id", g).eq("user_id", row.taker_id).maybeSingle() : { data: null };
        if (seat && row.taker_id !== me) return "Someone else has that one.";
        return ok(await admin.from("group_packing").update({ taker_id: me, done: false }).eq("id", c.id).eq("group_id", g));
      }
      return ok(await admin.from("group_packing").update({ taker_id: null, done: false }).eq("id", c.id).eq("group_id", g).eq("taker_id", me));
    }
    case "packed":
      return ok(await admin.from("group_packing").update({ done: c.on }).eq("id", c.id).eq("group_id", g).eq("taker_id", me));
    case "unpack": {
      const row = await own("group_packing", c.id, "added_by");
      if (row && !runs && row.added_by !== me) return "Only whoever added it, or runs the group, can take it off.";
      return ok(await admin.from("group_packing").delete().eq("id", c.id).eq("group_id", g));
    }
    case "adult":
      return (await confirmAdult(admin, user, true)) ? null : ADULTS_ONLY;
    case "say":
      if (!isAdult(user)) return ADULTS_ONLY;
      ok(await admin.from("group_messages").insert({ group_id: g, sender_id: me, body: c.body }));
      return ok(await admin.from("group_seen").upsert({ group_id: g, user_id: me, seen_at: now }, { onConflict: "group_id,user_id" }));
    case "unsay":
      return ok(await admin.from("group_messages").delete().eq("id", c.id).eq("group_id", g).eq("sender_id", me));
    case "seen":
      return ok(await admin.from("group_seen").upsert({ group_id: g, user_id: me, seen_at: now }, { onConflict: "group_id,user_id" }));
  }
}
