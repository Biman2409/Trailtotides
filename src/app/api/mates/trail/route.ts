import { NextRequest, NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isAdult } from "@/lib/people";
import { isAdventure, trailPeople } from "@/lib/matesServer";

// GET ?slug= — who can tell you about this adventure, and who's looking for company on it.
// Asked from the browser because adventure pages are cached and shared, while this depends on who's looking.
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!isAdventure(slug)) return NextResponse.json({ error: "unknown" }, { status: 404 });
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ signedIn: false });
  if (user.user_metadata?.role === "operator") return NextResponse.json({ signedIn: true, operator: true });
  try {
    const people = await trailPeople(createAdminClient(), user.id, slug);
    return NextResponse.json({ signedIn: true, ...people, me: { ...people.me, adult: isAdult(user) } });
  } catch (e) {
    console.error("trail people:", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
