import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimitShared, getClientIp } from "@/lib/rateLimit";
import { notify } from "@/lib/newsServer";
import { peopleLinks } from "@/lib/peopleServer";
import { z } from "zod";

type Comment = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  userId?: string;
};

// Storage keys are built from `slug`, so it's held to safe path characters. The name is no longer
// taken from the request: it comes from the signed-in account, so no one can post as someone else.
const commentSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9-]+$/),
  body: z.string().trim().min(1).max(1000),
});

const STORAGE_BUCKET = "story-comments";
const admin = createAdminClient();

function ensureBucket() {
  return admin.storage.listBuckets().then(({ data: buckets }) => {
    if (!buckets?.find((b) => b.name === STORAGE_BUCKET)) {
      return admin.storage.createBucket(STORAGE_BUCKET, { public: true });
    }
  });
}

async function readJson(path: string): Promise<unknown> {
  const { data } = await admin.storage.from(STORAGE_BUCKET).download(path);
  if (!data) return null;
  try { return JSON.parse(await data.text()); } catch { return null; }
}

/** What anyone can see of a comment: never the account id behind it */
const shown = (c: Comment, links?: Map<string, string>) => ({ id: c.id, name: c.name, body: c.body, createdAt: c.createdAt, handle: links?.get(c.userId ?? "") ?? null });

const isComment = (c: unknown): c is Comment =>
  !!c && typeof c === "object" && typeof (c as Comment).id === "string" && typeof (c as Comment).body === "string";

/**
 * A story's comments, newest first: the older single file (`<slug>.json`, from before comments were
 * saved one per file) plus one file per comment in the `<slug>/` folder. One file per comment means
 * two people posting at once can't overwrite each other, which a shared file allowed.
 */
async function readComments(slug: string): Promise<Comment[]> {
  const legacy = await readJson(`${slug}.json`);
  const old = Array.isArray(legacy) ? legacy : (legacy as { comments?: unknown[] } | null)?.comments ?? [];
  const { data: files } = await admin.storage.from(STORAGE_BUCKET).list(slug, { limit: 500, sortBy: { column: "name", order: "desc" } });
  const fresh = await Promise.all((files ?? []).filter((f) => f.name.endsWith(".json")).map((f) => readJson(`${slug}/${f.name}`)));
  const all = [...fresh, ...old].filter(isComment);
  return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug || !/^[a-z0-9-]{1,100}$/.test(slug)) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  try {
    await ensureBucket();
    const comments = await readComments(slug);
    const { data: { user } } = await (await createServerClient()).auth.getUser();
    const links = await peopleLinks(admin, user?.id, comments.map((c) => c.userId));
    return NextResponse.json({ comments: comments.map((c) => shown(c, links)) });
  } catch {
    return NextResponse.json({ comments: [] });
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in to join the conversation." }, { status: 401 });

  const { allowed, retryAfterMs } = await rateLimitShared(`story-comment:${user.id}:${getClientIp(req)}`, 10, 5 * 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "You're on a roll. Give it a few minutes before the next comment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const parsed = commentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Write something first, up to 1,000 characters." }, { status: 400 });
  }
  const { slug, body } = parsed.data;
  const name = String(user.user_metadata?.full_name || user.user_metadata?.username || "Traveller").slice(0, 60);

  try {
    await ensureBucket();
    const createdAt = new Date().toISOString();
    const newComment: Comment = { id: crypto.randomUUID(), name, body, createdAt, userId: user.id };
    // Sortable file name (time first), unique per comment
    const path = `${slug}/${createdAt.replace(/[:.]/g, "-")}-${newComment.id.slice(0, 8)}.json`;
    const { error } = await admin.storage
      .from(STORAGE_BUCKET)
      .upload(path, new TextEncoder().encode(JSON.stringify(newComment)), { contentType: "application/json", upsert: false });

    if (error) throw error;
    const { data: story } = await admin.from("stories").select("submitted_by").eq("slug", slug).eq("status", "published").maybeSingle();
    if (story?.submitted_by) await notify(admin, { user: story.submitted_by, actor: user.id, kind: "story_comment", ref: newComment.id, slug });
    return NextResponse.json(shown(newComment));
  } catch (e) {
    console.error("story comment post error:", e);
    return NextResponse.json({ error: "Your comment didn't go through. It's still here, so please try again." }, { status: 500 });
  }
}
