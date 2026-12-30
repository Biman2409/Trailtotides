import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { loadUserBadges, claimNews, noteCompare } from "@/lib/userAchievements";
import { rateLimit } from "@/lib/rateLimit";

const failed = (e: unknown) => { console.error("achievements:", e); return NextResponse.json({ error: SAY.oops }, { status: 500 }); };

// GET — everything the Trophy Cabinet needs: earned badge ids plus the counts
// behind them, so locked badges can show progress.
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });
  try {
    const { totalXP, engagement, earned } = await loadUserBadges(createAdminClient(), user);
    return NextResponse.json({ totalXP, engagement, earnedIds: earned.map((b) => b.id) });
  } catch (e) { return failed(e); }
}

// POST — badges, XP and levels earned since the last check, for the pop-ups.
// Body: { known?: string[], action?: string }. `known` is the badges this browser announced before
// that was kept on the account; `action` is what they just did, which earns nothing by itself.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });

  const { allowed } = rateLimit(`achievements:${user.id}`, 60, 5 * 60_000);
  if (!allowed) return NextResponse.json({ error: SAY.slowDown }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const known = Array.isArray(body?.known) ? (body.known as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 100) : undefined;
  const action = typeof body?.action === "string" ? body.action : undefined;

  try {
    const admin = createAdminClient();
    if (action === "compare") await noteCompare(admin, user.id);
    return NextResponse.json(await claimNews(admin, user.id, await loadUserBadges(admin, user), known, action));
  } catch (e) { return failed(e); }
}
