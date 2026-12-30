import { formProblem } from "@/lib/messages";
import { NextRequest, NextResponse, after } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { saveStoryToStorage } from "@/lib/stories";
import { rateLimitShared, getClientIp } from "@/lib/rateLimit";
import { z } from "zod";
import { STORY_ACTIVITIES, STORY_LIMITS, wordCount } from "@/lib/storyView";
import { storySlug, tagsFor } from "@/lib/storyText";
import { sendStoryAlert } from "@/lib/email";

// Messages are shown to the writer as-is, so they say what to fix
const storySubmitSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(STORY_LIMITS.title, "The title is too long."),
  excerpt: z.string().trim().min(1, "Add a short hook.").max(STORY_LIMITS.excerpt, "The hook is too long."),
  body: z.string().trim().max(STORY_LIMITS.body, "The story is too long for one post.").refine((b) => wordCount(b) >= STORY_LIMITS.minWords, "The story is too short. Tell us a bit more."),
  authorName: z.string().trim().min(1, "Add your name.").max(100),
  authorRole: z.string().trim().min(1, "Add a tagline to show under your name.").max(100),
  authorBio: z.string().trim().min(20, "Add a short bio, a sentence or two.").max(1000),
  dateOfAdventure: z.string().trim().min(1, "Add when it happened.").max(50),
  region: z.string().trim().min(1, "Add where it happened.").max(100),
  activity: z.enum(STORY_ACTIVITIES, { message: "Pick the kind of trip." }),
  // https only: the photo is shown on the public site
  heroImageUrl: z.string().trim().max(2000).refine((u) => {
    try { return new URL(u).protocol === "https:"; } catch { return false; }
  }, "The photo link must start with https://"),
});

export async function POST(req: NextRequest) {
  const { allowed, retryAfterMs } = await rateLimitShared(`story-submit:${getClientIp(req)}`, 5, 30 * 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "That's a lot of stories in one sitting. Your draft is saved, so try again in half an hour." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  try {
    const parsed = storySubmitSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: formProblem(parsed.error.issues[0]?.message) }, { status: 400 });
    }
    const {
      title,
      excerpt,
      body: storyBody,
      authorName,
      authorRole,
      authorBio,
      dateOfAdventure,
      region,
      activity,
      heroImageUrl,
    } = parsed.data;

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const slug = storySlug(title) || `story-${Date.now()}`;

    // Their own photo if they've added one, else the drawn face they picked
    const meta = user?.user_metadata ?? {};
    const authorAvatar = typeof meta.avatar_url === "string" && meta.avatar_url.startsWith("https://") ? meta.avatar_url : meta.avatar_id ? `/avatars/avatar-${meta.avatar_id}.png` : "";
    const tagList = tagsFor(`${title} ${excerpt}`, region, activity);

    const now = new Date().toISOString();

    const storyRecord = {
      id: crypto.randomUUID(),
      slug,
      title,
      excerpt,
      body: storyBody,
      author_name: authorName,
      author_role: authorRole,
      author_bio: authorBio,
      author_avatar: authorAvatar,
      hero_image: heroImageUrl,
      tags: tagList,
      region,
      date: dateOfAdventure,
      status: "pending" as const,
      submitted_by: user?.id ?? null,
      created_at: now,
      updated_at: now,
    };

    // Save to the `stories` table — the single source of truth for both the
    // admin moderation queue and the public site.
    const adminClient = createAdminClient();

    // Sent again because the first answer never reached them: it's here already
    const { data: same } = await adminClient.from("stories").select("id, submitted_by").eq("status", "pending").eq("title", title).eq("body", storyBody).limit(5);
    if (same?.some((s) => s.submitted_by === storyRecord.submitted_by)) return NextResponse.json({ success: true });

    let { error } = await adminClient.from("stories").insert(storyRecord);

    // `slug` is UNIQUE — two submissions with the same/similar title collide
    // (e.g. two "My First Trek" posts). Retry once with a disambiguated slug
    // instead of failing the submission outright.
    if (error?.code === "23505") {
      storyRecord.slug = `${slug}-${Date.now().toString(36).slice(-5)}`;
      ({ error } = await adminClient.from("stories").insert(storyRecord));
    }

    if (!error) {
      after(async () => {
        const sent = await sendStoryAlert({ title, author: authorName, region, words: wordCount(storyBody) });
        if ("error" in sent) console.error("story alert email:", sent.error);
      });
      return NextResponse.json({ success: true });
    }

    // If the table doesn't exist on this project yet, fall back to Storage so
    // the submission isn't lost outright.
    if (error.message?.includes("Could not find the table")) {
      const saved = await saveStoryToStorage(storyRecord);
      if (!saved) {
        return NextResponse.json({ error: "We couldn't save your story. Your draft is still on this device, so please try again." }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    console.error("story submission db error:", error);
    return NextResponse.json({ error: "We couldn't save your story. Your draft is still on this device, so please try again." }, { status: 500 });
  } catch (err) {
    console.error("story submit route error:", err);
    return NextResponse.json({ error: "We couldn't save your story. Your draft is still on this device, so please try again." }, { status: 500 });
  }
}