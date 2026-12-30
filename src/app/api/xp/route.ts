import { NextResponse } from "next/server";
import { SAY } from "@/lib/messages";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { loadUserBadges } from "@/lib/userAchievements";

// GET — your XP, and how many of each thing it came from. There is no way to ask for XP here: it's
// counted from what's on the account (lib/userAchievements.ts).
export async function GET() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ xp: 0, counts: {}, engagement: {} });
  try {
    const { totalXP, counts, engagement } = await loadUserBadges(createAdminClient(), user);
    return NextResponse.json({ xp: totalXP, counts, engagement });
  } catch (e) {
    console.error("xp:", e);
    return NextResponse.json({ error: SAY.oops }, { status: 500 });
  }
}
