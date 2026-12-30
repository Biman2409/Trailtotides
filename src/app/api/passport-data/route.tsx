import { NextResponse } from "next/server";
import { computePassportData, publicPassportUserId } from "@/lib/passportData";
import { personFor } from "@/lib/peopleServer";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export const runtime = "edge";
export const dynamic = "force-dynamic";

/** Someone else's passport: their link is on, or this viewer may open their profile and it's on there */
async function sharedPassportId(username: string): Promise<string | undefined> {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (user) {
    const person = await personFor(createAdminClient(), user.id, username).catch(() => null);
    if (person?.access === "full" && person.privacy.shown.includes("passport")) return person.user.id;
  }
  return publicPassportUserId(username);
}

export async function GET(req: Request) {
  const url = new URL(req.url);

  const u = url.searchParams.get("u");
  const publicId = u ? await sharedPassportId(u) : undefined;
  if (u && !publicId) return NextResponse.json({ error: "This passport isn't public." }, { status: 404 });

  const data = await computePassportData(url.origin, url.searchParams.get("demo"), publicId);
  if (!data) {
    return NextResponse.json({ error: "Log in to view your Adventure Passport." }, { status: 401 });
  }
  return NextResponse.json(data);
}
