import { SAY } from "@/lib/messages";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { z } from "zod";

const admin = createAdminClient();

const operatorRatingSchema = z.object({
  slug: z.string().min(1),
  operatorName: z.string().trim().min(1).max(200),
  rating: z.number().int().min(1).max(5),
});

// GET /api/operator-ratings?slug=<slug>
// Returns aggregated traveller ratings per operator for the adventure, shown
// beside each operator's Google rating from the first one.
// { ratings: { [operatorNameNorm]: { avg: number; count: number } } }
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  const { data, error } = await admin
    .from("operator_ratings")
    .select("operator_name, rating")
    .eq("adventure_slug", slug);

  if (error) {
    if (error.code === "PGRST205" || error.message?.includes("operator_ratings")) {
      return NextResponse.json({ ratings: {} });
    }
    console.error("operator-ratings GET error:", error);
    return NextResponse.json({ error: "We couldn't load the ratings. Please try again." }, { status: 500 });
  }

  // Aggregate by normalized operator name
  const agg: Record<string, { sum: number; count: number }> = {};
  for (const row of data ?? []) {
    const key = row.operator_name;
    if (!agg[key]) agg[key] = { sum: 0, count: 0 };
    agg[key].sum += row.rating;
    agg[key].count += 1;
  }

  const ratings: Record<string, { avg: number; count: number }> = {};
  for (const [key, val] of Object.entries(agg)) {
    ratings[key] = { avg: Math.round((val.sum / val.count) * 10) / 10, count: val.count };
  }

  return NextResponse.json({ ratings });
}

// POST /api/operator-ratings
// Body: { slug, operatorName, rating }
export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });

  const { allowed } = rateLimit(`operator-rating-post:${user.id}`, 20, 30 * 60_000);
  if (!allowed) return NextResponse.json({ error: SAY.slowDown }, { status: 429 });

  const parsed = operatorRatingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: SAY.stale }, { status: 400 });
  }
  const { slug, operatorName, rating } = parsed.data;

  const norm = operatorName.toLowerCase();

  const { error } = await admin
    .from("operator_ratings")
    .upsert(
      {
        adventure_slug: slug,
        operator_name: norm,
        operator_name_display: operatorName.trim(),
        user_id: user.id,
        rating,
      },
      { onConflict: "adventure_slug,operator_name,user_id" }
    );

  if (error) {
    console.error("operator-ratings POST error:", error);
    return NextResponse.json({ error: "Your operator rating didn't go through. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
