import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/apiUser";
import { waitingRequests } from "@/lib/peopleServer";

// GET — how many Trail Mate requests are waiting for the caller, for the dot in the menu
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  return NextResponse.json({ waiting: await waitingRequests(createAdminClient(), auth.user.id) });
}
