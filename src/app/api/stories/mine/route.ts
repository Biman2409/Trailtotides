import { NextResponse } from "next/server";
import { SAY } from "@/lib/messages";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { MyStory } from "@/lib/storyView";

// GET — the stories you've sent in and where each one stands
export async function GET() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ stories: [] });
  const { data, error } = await createAdminClient().from("stories").select("slug, title, status, created_at").eq("submitted_by", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) {
    console.error("my stories:", error);
    return NextResponse.json({ error: SAY.oops }, { status: 500 });
  }
  return NextResponse.json({ stories: data as MyStory[] });
}
