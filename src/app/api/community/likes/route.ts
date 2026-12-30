import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { likesAllowed, saveLike, TOO_MANY_LIKES } from "@/lib/likesServer";
import { communityCounts, NO_COUNTS } from "@/lib/photosServer";
import { slugOf } from "@/lib/matesServer";
import { notify } from "@/lib/newsServer";
import { ownerOf, targetSchema } from "../target";

const admin = createAdminClient();
const likeSchema = targetSchema.extend({ on: z.boolean(), visitor: z.uuid().optional() });

// POST /api/community/likes { kind, id, on, visitor? } — like or unlike someone else's photo or
// review. Photos can be liked without an account; reviews need one.
export async function POST(req: NextRequest) {
  const { data: { user } } = await (await createServerClient()).auth.getUser();
  const parsed = likeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: SAY.stale }, { status: 400 });
  const { kind, id, on, visitor } = parsed.data;
  if (!user && (kind !== "photo" || !visitor)) return NextResponse.json({ error: "Log in to like this." }, { status: 401 });
  if (!(await likesAllowed(req, user?.id))) return NextResponse.json({ error: TOO_MANY_LIKES }, { status: 429 });

  const owner = await ownerOf(admin, kind, id);
  if (!owner) return NextResponse.json({ error: `This ${kind} has been taken down, so there's nothing left to like.` }, { status: 404 });
  if (owner === user?.id) return NextResponse.json({ error: `It's a good ${kind}, but you can't like your own.` }, { status: 403 });

  const saved = await saveLike(admin, req, { column: kind === "photo" ? "photo_id" : "review_id", id, on, userId: user?.id, visitorId: kind === "photo" ? visitor : undefined });
  if (saved === "too many") return NextResponse.json({ error: TOO_MANY_LIKES }, { status: 429 });
  if (saved === "failed") return NextResponse.json({ error: "Your like didn't stick. Please try again." }, { status: 500 });
  if (user && saved === "new") await notify(admin, { user: owner, actor: user.id, kind: `${kind}_like`, ref: id, slug: await slugOf(admin, kind, id) });
  const counts = (await communityCounts(admin, kind, [id], user?.id)).get(id) ?? NO_COUNTS;
  return NextResponse.json({ likes: counts.likes, liked: on });
}
