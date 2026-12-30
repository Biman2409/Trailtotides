import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/apiUser";
import { mateCounts } from "@/lib/matesServer";

// GET — what's waiting for the caller at Trail Mates (requests, unread messages, news), for the menu
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const counts = await mateCounts(createAdminClient(), auth.user.id);
  return NextResponse.json({ ...counts, waiting: counts.requests + counts.chats + counts.news + counts.groupChat });
}
