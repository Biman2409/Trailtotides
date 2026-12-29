/**
 * GET /api/photos/mine
 * Returns all photos uploaded by the current authenticated user,
 * each enriched with the adventure's lat/lng for map pinning.
 */

import { SAY } from "@/lib/messages";
import { createClient as createServerClient, createAdminClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { adventures } from "@/lib/data";
import { photosBy } from "@/lib/photosServer";

const admin = createAdminClient();

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAY.loggedOut }, { status: 401 });

  const photos = (await photosBy(admin, user.id)).flatMap((photo) => {
    const adv = adventures.find((a) => a.slug === photo.slug);
    return adv ? [{ ...photo, lat: adv.lat, lng: adv.lng, adventureName: adv.name }] : [];
  });
  return NextResponse.json({ photos });
}
