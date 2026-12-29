"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { findUserByUsername } from "@/lib/resolveUsername";
import { parseEmail, requestEmailChange } from "@/lib/emailChangeRequest";
import { USERNAME_RE, USERNAME_RULE_TEXT } from "@/lib/username";

export async function updateProfile(formData: FormData): Promise<{ error?: string; notice?: string }> {
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const fullName = formData.get("fullName") as string;
  const phone = formData.get("phone") as string;
  const newUsername = (formData.get("username") as string)?.toLowerCase().trim();
  const typedEmail = formData.get("email");
  const newEmail = typedEmail ? parseEmail(typedEmail) : null;
  if (typedEmail && !newEmail) return { error: "Enter a valid email address." };

  // Username availability check if changed
  if (newUsername && newUsername !== (user.user_metadata?.username ?? "")) {
    if (!USERNAME_RE.test(newUsername)) {
      throw new Error(`${USERNAME_RULE_TEXT}.`);
    }
    // Check every page of users (not just the first 1,000), and if the lookup itself fails don't
    // guess in either direction.
    let match: Awaited<ReturnType<typeof findUserByUsername>>;
    try {
      match = await findUserByUsername(adminClient, newUsername);
    } catch (err) {
      console.error("profile username lookup failed:", err);
      throw new Error("Couldn't check that username right now. Please try again.");
    }
    if (match && match.id !== user.id) throw new Error(`@${newUsername} is already taken.`);
  }

  // Update auth user
  await adminClient.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      full_name: fullName,
      username: newUsername || user.user_metadata?.username,
      phone,
    },
  });

  // Update profiles table
  await supabase.from("profiles").update({
    full_name: fullName,
    phone,
    ...(newUsername ? { username: newUsername } : {}),
    updated_at: new Date().toISOString(),
  }).eq("id", user.id);

  revalidatePath("/profile");

  // A new address only takes effect once the link sent to it is confirmed
  if (newEmail && newEmail !== user.email) {
    const asked = await requestEmailChange(user, newEmail);
    return "error" in asked ? { error: `Your other details are saved. ${asked.error}` } : asked;
  }
  return {};
}

export async function changePassword(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const currentPassword = formData.get("currentPassword") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!currentPassword) throw new Error("Please enter your current password.");
  if (newPassword.length < 6) throw new Error("New password must be at least 6 characters.");
  if (newPassword !== confirmPassword) throw new Error("Passwords do not match.");

  // Verify current password by re-authenticating
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email!,
    password: currentPassword,
  });
  if (signInError) throw new Error("Current password is incorrect.");

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);

  return { success: true };
}
