import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { z } from "zod";

const consentSchema = z.object({
  consentedAt: z.string(),
  consentVersion: z.number().int().positive(),
});

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ consent: null });

  const consent = user.user_metadata?.ace_consent ?? null;
  return NextResponse.json({ consent });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });

  const parsed = consentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: SAY.stale }, { status: 400 });
  }

  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      ace_consent: parsed.data,
    },
  });

  return NextResponse.json({ ok: true });
}
