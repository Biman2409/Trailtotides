import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notify } from "@/lib/newsServer";
import { rateLimitShared } from "@/lib/rateLimit";

const schema = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,120}$/), on: z.boolean() });

// POST /api/stories/like { slug, on } — the heart on a story. Everyone's list of liked stories lives
// in their browser (lib/storyLikes); for members it's saved here too, so the author hears about it.
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ saved: false });

  const { allowed } = await rateLimitShared(`community-like:${user.id}`, 120, 10 * 60_000);
  if (!allowed) return NextResponse.json({ error: "That's a lot of love. Give the heart a rest and try again in a few minutes." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  const { slug, on } = parsed.data;

  const admin = createAdminClient();
  const { data: story, error: missing } = await admin.from("stories").select("id, submitted_by").eq("slug", slug).eq("status", "published").maybeSingle();
  // Your own story can sit in your list, but it isn't a like
  if (!missing && (!story || story.submitted_by === user.id)) return NextResponse.json({ saved: false });
  const likes = admin.from("community_likes");
  const { error } = missing ? { error: missing } : on
    ? await likes.insert({ story_id: story!.id, user_id: user.id })
    : await likes.delete().eq("story_id", story!.id).eq("user_id", user.id);
  // 23505: already liked, on another device
  if (error && error.code !== "23505") {
    console.error("story like error:", error);
    return NextResponse.json({ error: "Your like didn't stick. Please try again." }, { status: 500 });
  }
  if (on && !error && story!.submitted_by) await notify(admin, { user: story!.submitted_by, actor: user.id, kind: "story_like", ref: story!.id, slug });
  return NextResponse.json({ saved: true });
}
