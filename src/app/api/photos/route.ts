/**
 * Adventure photos API. The images are in the public "adventure-photos" bucket and the list of them
 * is the `adventure_photos` table.
 */

import { SAY } from "@/lib/messages";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { rateLimitShared } from "@/lib/rateLimit";
import { adventures } from "@/lib/data";
import { bytesMatchType } from "@/lib/imageSniff";
import { peopleLinks } from "@/lib/peopleServer";
import { MAX_PHOTOS_PER_ADVENTURE, publicName, type CommunityCounts } from "@/lib/community";
import { communityCounts, NO_COUNTS, PHOTO_BUCKET as BUCKET, type PhotoRow } from "@/lib/photosServer";

const admin = createAdminClient();

const MAX_SIZE = 8 * 1024 * 1024; // 8MB
const EXT_FOR_TYPE: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
const LIMIT_MESSAGE = `You can add up to ${MAX_PHOTOS_PER_ADVENTURE} photos to one adventure, and you've used them all. Remove one to make room.`;
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** What a visitor's browser gets: "you added this", never whose account it was */
const shown = ({ user_id, path: _path, ...p }: PhotoRow, viewer: string | undefined, counts: CommunityCounts = NO_COUNTS, handle: string | null = null) => {
  void _path;
  return { ...p, ...counts, handle, mine: !!viewer && viewer === user_id };
};

// GET /api/photos?slug=<slug>
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  const { data, error } = await admin.from("adventure_photos").select("*").eq("slug", slug)
    .order("created_at", { ascending: false }).limit(300);
  if (error) {
    console.error("photos GET error:", error);
    return NextResponse.json({ error: "We couldn't load the photos. Refresh the page to try again." }, { status: 500 });
  }
  const photos = data as PhotoRow[];
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  const [counts, links] = await Promise.all([
    communityCounts(admin, "photo", photos.map((p) => p.id), user?.id),
    peopleLinks(admin, user?.id, photos.map((p) => p.user_id)),
  ]);
  return NextResponse.json({ photos: photos.map((p) => shown(p, user?.id, counts.get(p.id), links.get(p.user_id) ?? null)) });
}

// POST /api/photos — upload a photo
export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in to add your photo." }, { status: 401 });

  const { allowed } = await rateLimitShared(`photo-upload:${user.id}`, 20, 30 * 60_000);
  if (!allowed) return NextResponse.json({ error: SAY.photoTooMany }, { status: 429 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const slug = form?.get("slug");
  const captionField = form?.get("caption");
  const caption = typeof captionField === "string" ? captionField.trim().slice(0, 120) : "";

  if (!(file instanceof File) || typeof slug !== "string") return NextResponse.json({ error: SAY.photoMissing }, { status: 400 });
  // The slug becomes the storage folder: only a real adventure's slug is accepted
  if (!adventures.some((a) => a.slug === slug)) return NextResponse.json({ error: SAY.noAdventure }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: SAY.photoTooBig(8) }, { status: 400 });
  // Extension from the checked file type, never from the uploaded file's name
  const ext = EXT_FOR_TYPE[file.type];
  if (!ext) return NextResponse.json({ error: SAY.photoType }, { status: 400 });
  const bytes = await file.arrayBuffer();
  // The declared type is the sender's claim; the first bytes say what the file really is
  if (!bytesMatchType(bytes, file.type)) return NextResponse.json({ error: SAY.photoFake }, { status: 400 });

  // Asked before uploading, to save sending a file that can't be kept; the database has the last word
  const { count } = await admin.from("adventure_photos").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("slug", slug);
  if ((count ?? 0) >= MAX_PHOTOS_PER_ADVENTURE) return NextResponse.json({ error: LIMIT_MESSAGE }, { status: 409 });

  const id = crypto.randomUUID();
  const path = `${slug}/${id}.${ext}`;
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: file.type, upsert: false });
  if (uploadError) {
    console.error("photos upload error:", uploadError);
    return NextResponse.json({ error: SAY.photoFailed }, { status: 500 });
  }

  const { data: photo, error } = await admin.from("adventure_photos").insert({
    id,
    slug,
    user_id: user.id,
    username: publicName(user),
    avatar_id: user.user_metadata?.avatar_id ?? null,
    caption,
    url: admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
    path,
  }).select().single();

  if (error || !photo) {
    // Not on the list means nobody would ever see it: take the file back and say so
    await admin.storage.from(BUCKET).remove([path]);
    if (error?.message?.includes("photo_limit")) return NextResponse.json({ error: LIMIT_MESSAGE }, { status: 409 });
    console.error("photos insert error:", error);
    return NextResponse.json({ error: SAY.photoFailed }, { status: 500 });
  }
  return NextResponse.json({ photo: shown(photo as PhotoRow, user.id) });
}

// DELETE /api/photos?id=<id> — remove your own photo
export async function DELETE(req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id || !UUID_RE.test(id)) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  // Off the list first (likes and comments go with it), then the file
  const { data: gone, error } = await admin.from("adventure_photos").delete().eq("id", id).eq("user_id", user.id).select("path");
  if (error) {
    console.error("photos DELETE error:", error);
    return NextResponse.json({ error: "We couldn't remove that photo. Please try again." }, { status: 500 });
  }
  if (!gone.length) return NextResponse.json({ error: SAY.gone }, { status: 404 });
  await admin.storage.from(BUCKET).remove(gone.map((p) => p.path));
  return NextResponse.json({ success: true });
}
