import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { MAX_COMMENT, publicName, type CommunityComment } from "@/lib/community";
import { peopleLinks } from "@/lib/peopleServer";
import { slugOf } from "@/lib/matesServer";
import { notify } from "@/lib/newsServer";
import { column, commentable, commentTarget } from "../target";

const admin = createAdminClient();
const commentSchema = commentTarget.extend({ body: z.string().trim().min(1).max(MAX_COMMENT) });
const FIELDS = "id, username, body, created_at, user_id";

/** What a visitor's browser gets: "you wrote this", never whose account it was */
const shown = ({ user_id, ...c }: Omit<CommunityComment, "mine" | "handle"> & { user_id: string }, viewer?: string, handle: string | null = null): CommunityComment =>
  ({ ...c, handle, mine: !!viewer && viewer === user_id });

// GET /api/community/comments?kind=photo|review|moment&id=<id> — the latest 200, oldest first
export async function GET(req: NextRequest) {
  const parsed = commentTarget.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  const trip = parsed.data.kind === "moment" ? user && await commentable(admin, user.id, "moment", parsed.data.id).catch(() => null) : undefined;
  if (trip === null) return NextResponse.json({ error: SAY.gone }, { status: 404 });
  const { data, error } = await admin.from("community_comments").select(FIELDS)
    .eq(column(parsed.data.kind), parsed.data.id).order("created_at", { ascending: false }).limit(200);
  if (error) {
    console.error("community comments GET error:", error);
    return NextResponse.json({ error: "We couldn't load the comments. Please try again." }, { status: 500 });
  }
  const seen = data.filter((c) => !trip?.blocked?.has(c.user_id));
  const links = await peopleLinks(admin, user?.id, seen.map((c) => c.user_id));
  return NextResponse.json({ comments: seen.reverse().map((c) => shown(c, user?.id, links.get(c.user_id) ?? null)) });
}

// POST /api/community/comments { kind, id, body }
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in to join the conversation." }, { status: 401 });

  const parsed = commentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: `Write something first, up to ${MAX_COMMENT} characters.` }, { status: 400 });

  const { allowed } = await rateLimitShared(`community-comment:${user.id}`, 10, 5 * 60_000);
  if (!allowed) return NextResponse.json({ error: "You're on a roll. Give it a few minutes before the next comment." }, { status: 429 });

  const { kind, id, body } = parsed.data;
  const on = await commentable(admin, user.id, kind, id);
  if (!on) return NextResponse.json({ error: `This ${kind === "moment" ? "trip" : kind} has been taken down, so there's nothing left to reply to.` }, { status: 404 });

  const { data, error } = await admin.from("community_comments")
    .insert({ [column(kind)]: id, user_id: user.id, username: publicName(user), body }).select(FIELDS).single();
  if (error) {
    console.error("community comments POST error:", error);
    return NextResponse.json({ error: "Your comment didn't go through. It's still here, so please try again." }, { status: 500 });
  }
  const slug = kind === "moment" ? on.slug : await slugOf(admin, kind, id);
  await Promise.all(on.owners.map((owner) => notify(admin, { user: owner, actor: user.id, kind: `${kind}_comment`, ref: data.id, slug })));
  return NextResponse.json({ comment: shown(data, user.id) });
}

// DELETE /api/community/comments?id=<id> — delete your own comment
export async function DELETE(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });
  const id = z.uuid().safeParse(req.nextUrl.searchParams.get("id"));
  if (!id.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  const { data, error } = await admin.from("community_comments").delete().eq("id", id.data).eq("user_id", user.id).select("id");
  if (error) {
    console.error("community comments DELETE error:", error);
    return NextResponse.json({ error: "We couldn't delete that comment. Please try again." }, { status: 500 });
  }
  if (!data.length) return NextResponse.json({ error: SAY.gone }, { status: 404 });
  return NextResponse.json({ success: true });
}
