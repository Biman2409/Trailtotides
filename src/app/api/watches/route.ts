import { SAY } from "@/lib/messages";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, requireUser } from "@/lib/apiUser";
import { TRIP_ALERTS } from "@/lib/features";
import { offersFor, snapshot } from "@/lib/tripAlerts";
import { todayInIndia } from "@/lib/operatorPages";
import { rateLimit } from "@/lib/rateLimit";

// Trips someone asked to hear about: a trek, or one start date of it. The daily alerts job
// compares each with what it saw last and emails what changed.

const off = () => NextResponse.json({ error: "Alerts aren't available yet." }, { status: 404 });
const schema = z.object({
  slug: z.string().max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export async function GET() {
  if (!TRIP_ALERTS) return off();
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { data } = await auth.supabase.from("trip_watches")
    .select("id, slug, start_date, created_at").order("created_at", { ascending: false }).limit(50);
  return NextResponse.json({ watches: data ?? [] });
}

export async function POST(req: Request) {
  if (!TRIP_ALERTS) return off();
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  if (!rateLimit(`watch:${auth.user.id}`, 30, 3600_000).allowed) return NextResponse.json({ error: SAY.slowDown }, { status: 429 });
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  const { slug, date } = parsed.data;
  const today = todayInIndia(), offers = offersFor(slug);
  if (!Object.keys(offers).length || (date && date <= today)) return NextResponse.json({ error: "Those dates have passed, so there's nothing left to watch." }, { status: 400 });

  const { count } = await auth.supabase.from("trip_watches").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= 20) return NextResponse.json({ error: "You can watch up to 20 trips. Remove one on your profile first." }, { status: 400 });

  const { data, error } = await auth.supabase.from("trip_watches")
    .insert({ user_id: auth.user.id, slug, start_date: date, seen: snapshot(offers, today, date) }).select("id").single();
  // 23505: already watching it, which is what they asked for
  if (error && error.code !== "23505") return NextResponse.json({ error: "We couldn't set that alert. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true, id: data?.id });
}

export async function DELETE(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  await auth.supabase.from("trip_watches").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
