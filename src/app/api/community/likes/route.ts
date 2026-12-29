import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { communityCounts, NO_COUNTS } from "@/lib/photosServer";
import { column, ownerOf, targetSchema } from "../target";

const admin = createAdminClient();
const likeSchema = targetSchema.extend({ on: z.boolean() });

// POST /api/community/likes { kind, id, on } — like or unlike someone else's photo or review
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in to like this" }, { status: 401 });

  const { allowed } = await rateLimitShared(`community-like:${user.id}`, 120, 10 * 60_000);
  if (!allowed) return NextResponse.json({ error: "That's a lot of likes. Please try again in a few minutes." }, { status: 429 });

  const parsed = likeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { kind, id, on } = parsed.data;

  const owner = await ownerOf(admin, kind, id);
  if (!owner) return NextResponse.json({ error: `This ${kind} has been removed` }, { status: 404 });
  if (owner === user.id) return NextResponse.json({ error: `You can't like your own ${kind}` }, { status: 403 });

  const likes = admin.from("community_likes");
  const { error } = on
    ? await likes.insert({ [column(kind)]: id, user_id: user.id })
    : await likes.delete().eq(column(kind), id).eq("user_id", user.id);
  // 23505: already liked (a double tap, or another tab), which is what they asked for
  if (error && error.code !== "23505") {
    console.error("community like error:", error);
    return NextResponse.json({ error: "Couldn't save that just now. Please try again." }, { status: 500 });
  }
  const counts = (await communityCounts(admin, kind, [id], user.id)).get(id) ?? NO_COUNTS;
  return NextResponse.json({ likes: counts.likes, liked: on });
}
