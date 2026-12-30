import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { peopleLinks } from "@/lib/peopleServer";

// GET ?story=<slug> — the username to link a story's author to, or null. Asked from the browser
// because story pages are cached and shared, while this depends on who's looking.
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("story");
  if (!slug || !/^[a-z0-9-]{1,120}$/.test(slug)) return NextResponse.json({ handle: null });
  const admin = createAdminClient();
  const { data } = await admin.from("stories").select("submitted_by").eq("slug", slug).eq("status", "published").maybeSingle();
  if (!data?.submitted_by) return NextResponse.json({ handle: null });
  const { data: { user } } = await (await createClient()).auth.getUser();
  const links = await peopleLinks(admin, user?.id, [data.submitted_by]);
  return NextResponse.json({ handle: links.get(data.submitted_by) ?? null });
}
