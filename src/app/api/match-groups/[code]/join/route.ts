import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { tellGroup } from "@/lib/matesServer";
import { aceSchema, badCode, displayNameSchema, groupIdFor, readJson, requireUser } from "../../shared";

type Ctx = { params: Promise<{ code: string }> };

const joinSchema = z.object({ displayName: displayNameSchema, ace: aceSchema });

// POST — join with an invite code (joining again just refreshes your seat)
export async function POST(req: NextRequest, { params }: Ctx) {
  const { code } = await params;
  const invalid = badCode(code);
  if (invalid) return invalid;
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const parsed = joinSchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });

  // Joining again only refreshes a seat, which isn't news
  const already = await groupIdFor(auth.supabase, code);
  const { error } = await auth.supabase.rpc("join_match_group", {
    p_code: code, p_display_name: parsed.data.displayName, p_ace: parsed.data.ace,
  });
  if (error) {
    if (error.message.includes("group full")) return NextResponse.json({ error: "This group is full. Ask its owner to make room, or start your own." }, { status: 409 });
    if (error.message.includes("group not found")) return NextResponse.json({ error: "We can't find that group. The link may have been reset, so ask your friend for a new one." }, { status: 404 });
    // Someone in it has blocked them, or they've blocked someone in it. We don't say which.
    if (error.message.includes("group closed")) return NextResponse.json({ error: "You can't join this group. You can always start your own." }, { status: 403 });
    return NextResponse.json({ error: "We couldn't get you into the group. Please try again." }, { status: 500 });
  }
  if (!already) {
    const admin = createAdminClient(), { data: g } = await admin.from("match_groups").select("id").eq("invite_code", code).maybeSingle();
    if (g) await tellGroup(admin, g.id, { actor: auth.user.id, kind: "group_join" });
  }
  return NextResponse.json({ ok: true });
}
