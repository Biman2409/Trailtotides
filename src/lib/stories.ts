import { createAdminClient } from "@/lib/supabase/server";
import { stories as staticStories, type Story } from "@/lib/data";

export interface StoryDB {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  author_name: string;
  author_role: string;
  author_bio: string;
  author_avatar: string;
  hero_image: string;
  tags: string[];
  region: string;
  date: string;
  status: string;
  submitted_by: string | null;
  created_at: string;
  updated_at: string;
}

const STORAGE_BUCKET = "story-data";

const admin = createAdminClient();

/** Convert a static story (from data.ts) to StoryDB shape */
function staticToDB(s: Story): StoryDB {
  const now = new Date().toISOString();
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    excerpt: s.excerpt,
    body: "",
    author_name: s.author,
    author_role: s.authorRole || "",
    author_bio: s.authorBio || "",
    author_avatar: s.authorAvatar || "",
    hero_image: s.heroImage,
    tags: s.tags || [],
    region: s.region,
    date: s.adventureDate || "",
    status: "published",
    submitted_by: s.submittedBy || null,
    created_at: now,
    updated_at: now,
  };
}

/** Try fetching stories from Supabase Storage (JSON file list) */
async function getFromStorage(): Promise<StoryDB[]> {
  try {
    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.find((b) => b.name === STORAGE_BUCKET)) return [];

    const { data: files } = await admin.storage.from(STORAGE_BUCKET).list("stories");
    if (!files?.length) return [];

    const stories: StoryDB[] = [];
    for (const file of files) {
      if (!file.name.endsWith(".json")) continue;
      const { data } = await admin.storage.from(STORAGE_BUCKET).download(`stories/${file.name}`);
      if (!data) continue;
      const text = await data.text();
      try {
        const story = JSON.parse(text) as StoryDB;
        // Pending and rejected stories can sit in the bucket too; only published ones are public
        if (story.status === "published") stories.push(story);
      } catch {}
    }
    return stories.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  } catch {
    return [];
  }
}

/** Fetch a single story from Storage by slug */
async function getSingleFromStorage(slug: string): Promise<StoryDB | null> {
  try {
    const { data } = await admin.storage.from(STORAGE_BUCKET).download(`stories/${slug}.json`);
    if (!data) return null;
    const story = JSON.parse(await data.text()) as StoryDB;
    return story.status === "published" ? story : null;
  } catch {
    return null;
  }
}

/** Save a story to Storage as JSON */
export async function saveStoryToStorage(story: StoryDB): Promise<boolean> {
  try {
    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.find((b) => b.name === STORAGE_BUCKET)) {
      await admin.storage.createBucket(STORAGE_BUCKET, { public: false });
    }

    const json = JSON.stringify(story);
    const bytes = new TextEncoder().encode(json);
    const { error } = await admin.storage
      .from(STORAGE_BUCKET)
      .upload(`stories/${story.slug}.json`, bytes, {
        contentType: "application/json",
        upsert: true,
      });
    return !error;
  } catch {
    return false;
  }
}

/** The database decides what's published. The backup copies below are only for when it can't be
 *  reached: falling back because a story isn't there would bring deleted ones back. */
export async function getPublishedStories(): Promise<StoryDB[]> {
  // 1. Try Supabase DB (stories table)
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("stories")
      .select("*")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (!error) return data;
  } catch {}

  // 2. Try Supabase Storage
  const storage = await getFromStorage();
  if (storage.length > 0) return storage;

  // 3. Fallback to static data
  return staticStories.map(staticToDB);
}

export async function getStoryBySlug(slug: string): Promise<StoryDB | null> {
  // 1. Try Supabase DB
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("stories")
      .select("*")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();

    if (!error) return data;
  } catch {}

  // 2. Try Supabase Storage
  const stored = await getSingleFromStorage(slug);
  if (stored) return stored;

  // 3. Fallback to static data
  const s = staticStories.find((s) => s.slug === slug);
  return s ? staticToDB(s) : null;
}