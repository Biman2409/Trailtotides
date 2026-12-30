"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { deleteAccount } from "@/lib/deleteAccount";
import { DELETE_WORD, deletableBy } from "@/lib/deleteAccountRules";
import { rateLimitShared } from "@/lib/rateLimit";
import { SAY } from "@/lib/messages";

const NOT_DELETED = "We couldn't delete your account just now, so it's still here. Please try again, or email hello@trailtotides.com and we'll do it for you.";

/** Deletes the signed-in person's own account, after they've typed the word and proved it's them */
export async function deleteMyAccount(input: { word: string; password?: string }): Promise<{ error?: string }> {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user?.email) return { error: SAY.loggedOut };
  if (String(input?.word ?? "").trim().toUpperCase() !== DELETE_WORD) return { error: `Type ${DELETE_WORD} to confirm.` };

  try {
    const admin = createAdminClient();
    const { data: profile, error } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (error) throw error;
    const rule = deletableBy(profile?.role, user.identities);
    if (!rule.allowed) return { error: rule.why };

    if (rule.needsPassword) {
      const password = String(input.password ?? "");
      if (!password) return { error: "Enter your password, so we know it's you." };
      const { allowed } = await rateLimitShared(`delete-account:${user.id}`, 5, 15 * 60_000);
      if (!allowed) return { error: "Too many tries. Please wait 15 minutes, then try again." };
      // A client of its own, so checking the password doesn't start a new session here
      const check = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password });
      if (wrong) return { error: wrong.code === "invalid_credentials" ? "That's not your password. Nothing has been deleted." : "We couldn't check your password just now, so nothing has been deleted. Please try again in a few minutes." };
    }

    const { pages } = await deleteAccount(admin, user.id);
    for (const page of pages) revalidatePath(page);
  } catch (e) {
    console.error("delete my account:", e);
    return { error: NOT_DELETED };
  }

  const jar = await cookies();
  for (const { name } of jar.getAll()) if (/^sb-.*-auth-token/.test(name)) jar.delete(name);
  return {};
}
