import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/apiUser";
import { chatWith } from "@/lib/matesServer";

// POST { with } — the chat with someone, marking what they sent as read. Asked every few seconds
// while a chat is on screen, and a POST because it changes something.
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const who = (await req.json().catch(() => null))?.with;
  if (typeof who !== "string") return NextResponse.json({ thread: null }, { status: 400 });
  try {
    const admin = createAdminClient(), thread = await chatWith(admin, auth.user.id, who);
    if (!thread) return NextResponse.json({ thread: null }, { status: 404 });
    const { otherId, ...shown } = thread;
    const { data } = await admin.from("mate_messages").update({ read_at: new Date().toISOString() }).eq("recipient_id", auth.user.id).eq("sender_id", otherId).is("read_at", null).select("id");
    return NextResponse.json({ thread: shown, read: data?.length ?? 0 });
  } catch (e) {
    console.error("chat:", e);
    return NextResponse.json({ thread: null }, { status: 500 });
  }
}
