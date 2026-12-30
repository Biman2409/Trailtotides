import "server-only";
import { createClient, createAdminClient } from "@/lib/supabase/server";

/** Notes what an admin did, for the "Admin activity" list. `detail` is a name, or an account id
 *  (shown as the person's name while the account exists), never an email address. A note that can't
 *  be saved never stops the action itself. */
export async function logAdmin(action: string, detail = "") {
  try {
    const { data: { user } } = await (await createClient()).auth.getUser();
    const { error } = await createAdminClient().from("admin_log").insert({ admin_id: user?.id ?? null, action, detail: detail.slice(0, 300) });
    if (error) console.error("admin log:", error.message);
  } catch (e) {
    console.error("admin log:", e);
  }
}
