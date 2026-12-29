"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { readEmailChangeToken } from "@/lib/emailChange";
import { syncOperatorEmail } from "@/app/auth/operator-actions";

// The confirm button: the address changes here and nowhere else
export async function confirmEmailChange(formData: FormData) {
  const change = readEmailChangeToken(String(formData.get("token") ?? ""), process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!change || !user || user.id !== change.userId || (user.email ?? "") !== change.from) redirect("/auth/change-email?result=expired");

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(user.id, { email: change.to, email_confirm: true });
  if (error) {
    console.error("email change failed:", error.message);
    redirect(`/auth/change-email?result=${/already|registered|exists/i.test(error.message) ? "taken" : "failed"}`);
  }
  await admin.from("profiles").update({ email: change.to, updated_at: new Date().toISOString() }).eq("id", user.id);
  await syncOperatorEmail();

  revalidatePath("/settings");
  revalidatePath("/auth/operator-settings");
  redirect("/auth/change-email?result=done");
}
