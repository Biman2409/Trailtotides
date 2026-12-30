import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notify } from "@/lib/newsServer";
import { likesAllowed, saveLike, TOO_MANY_LIKES } from "@/lib/likesServer";

const admin = createAdminClient();
const schema = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,120}$/), on: z.boolean(), visitor: z.uuid().optional() });

// GET /api/stories/like — how many likes each published story has: { likes: { [slug]: n } }
export async function GET() {
  const { data, error } = await admin.from("stories").select("slug, community_likes(count)").eq("status", "published");
  if (error) {
    console.error("story likes:", error);
    return NextResponse.json({ error: SAY.oops }, { status: 500 });
  }
  return NextResponse.json({ likes: Object.fromEntries((data as { slug: string; community_likes: { count: number }[] }[]).map((s) => [s.slug, s.community_likes[0]?.count ?? 0])) });
}

// POST /api/stories/like { slug, on, visitor? } — the heart on a story, with or without an account.
// Everyone's own list of liked stories lives in their browser (lib/storyLikes).
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || (!user && !parsed.data.visitor)) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  if (!(await likesAllowed(req, user?.id))) return NextResponse.json({ error: TOO_MANY_LIKES }, { status: 429 });
  const { slug, on, visitor } = parsed.data;

  const { data: story, error: missing } = await admin.from("stories").select("id, submitted_by").eq("slug", slug).eq("status", "published").maybeSingle();
  if (missing) return NextResponse.json({ error: "Your like didn't stick. Please try again." }, { status: 500 });
  if (!story) return NextResponse.json({ error: "This story has been taken down, so there's nothing left to like." }, { status: 404 });

  // Your own story can sit in your list, but it isn't a like
  if (!user || story.submitted_by !== user.id) {
    const saved = await saveLike(admin, req, { column: "story_id", id: story.id, on, userId: user?.id, visitorId: visitor });
    if (saved === "too many") return NextResponse.json({ error: TOO_MANY_LIKES }, { status: 429 });
    if (saved === "failed") return NextResponse.json({ error: "Your like didn't stick. Please try again." }, { status: 500 });
    if (user && saved === "new" && story.submitted_by) await notify(admin, { user: story.submitted_by, actor: user.id, kind: "story_like", ref: story.id, slug });
  }
  const { count } = await admin.from("community_likes").select("id", { count: "exact", head: true }).eq("story_id", story.id);
  return NextResponse.json({ likes: count ?? 0 });
}
