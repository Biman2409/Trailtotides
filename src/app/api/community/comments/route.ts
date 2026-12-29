import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { MAX_COMMENT, publicName, type CommunityComment } from "@/lib/community";
import { column, ownerOf, targetSchema } from "../target";

const admin = createAdminClient();
const commentSchema = targetSchema.extend({ body: z.string().trim().min(1).max(MAX_COMMENT) });
const FIELDS = "id, username, body, created_at, user_id";

/** What a visitor's browser gets: "you wrote this", never whose account it was */
const shown = ({ user_id, ...c }: Omit<CommunityComment, "mine"> & { user_id: string }, viewer?: string): CommunityComment =>
  ({ ...c, mine: !!viewer && viewer === user_id });

// GET /api/community/comments?kind=photo|review&id=<id> — the latest 200, oldest first
export async function GET(req: NextRequest) {
  const parsed = targetSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { data, error } = await admin.from("community_comments").select(FIELDS)
    .eq(column(parsed.data.kind), parsed.data.id).order("created_at", { ascending: false }).limit(200);
  if (error) {
    console.error("community comments GET error:", error);
    return NextResponse.json({ error: "Could not load comments" }, { status: 500 });
  }
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  return NextResponse.json({ comments: data.reverse().map((c) => shown(c, user?.id)) });
}

// POST /api/community/comments { kind, id, body }
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in to comment" }, { status: 401 });

  const parsed = commentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: `Write something first, up to ${MAX_COMMENT} characters` }, { status: 400 });

  const { allowed } = await rateLimitShared(`community-comment:${user.id}`, 10, 5 * 60_000);
  if (!allowed) return NextResponse.json({ error: "Too many comments. Please try again in a few minutes." }, { status: 429 });

  const { kind, id, body } = parsed.data;
  if (!(await ownerOf(admin, kind, id))) return NextResponse.json({ error: `This ${kind} has been removed` }, { status: 404 });

  const { data, error } = await admin.from("community_comments")
    .insert({ [column(kind)]: id, user_id: user.id, username: publicName(user), body }).select(FIELDS).single();
  if (error) {
    console.error("community comments POST error:", error);
    return NextResponse.json({ error: "Couldn't post that just now. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ comment: shown(data, user.id) });
}

// DELETE /api/community/comments?id=<id> — delete your own comment
export async function DELETE(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = z.uuid().safeParse(req.nextUrl.searchParams.get("id"));
  if (!id.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { data, error } = await admin.from("community_comments").delete().eq("id", id.data).eq("user_id", user.id).select("id");
  if (error) {
    console.error("community comments DELETE error:", error);
    return NextResponse.json({ error: "Could not delete comment" }, { status: 500 });
  }
  if (!data.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
