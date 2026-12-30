import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { mateCounts } from "@/lib/matesServer";

/** Who's looking at a Trail Mates page, and what's waiting for them. Sends anyone logged out to log in. */
export async function viewer(path: string) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(path)}`);
  const admin = createAdminClient();
  return { user, admin, counts: await mateCounts(admin, user.id) };
}

/** What a page needs, or null (and a line in the log) when it can't be had */
export const orNull = <T,>(job: Promise<T>): Promise<T | null> => job.catch((e) => { console.error("trail mates page:", e); return null; });
