import { NextRequest, NextResponse } from "next/server";
import { badCode, groupIdFor, requireUser } from "../../shared";

type Ctx = { params: Promise<{ code: string }> };

// DELETE — leave the group (if you owned it, the longest-standing member takes over)
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { code } = await params;
  const invalid = badCode(code);
  if (invalid) return invalid;
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const group = await groupIdFor(auth.supabase, code);
  if (!group) return NextResponse.json({ error: "We can't find that group. The link may have been reset, so ask your friend for a new one." }, { status: 404 });

  const { error } = await auth.supabase.from("match_group_members").delete().eq("group_id", group.id).eq("user_id", auth.user.id);
  if (error) return NextResponse.json({ error: "You're still in the group, because that didn't go through. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
