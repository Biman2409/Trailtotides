"use server";

import { SAY, passwordProblem } from "@/lib/messages";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { sendPasswordChangedEmail } from "@/lib/email";
import { findUserByUsername } from "@/lib/resolveUsername";
import { parseEmail, requestEmailChange } from "@/lib/emailChangeRequest";
import { MIN_PASSWORD } from "@/lib/password";
import { USERNAME_RE, USERNAME_RULE_TEXT } from "@/lib/username";

// Problems come back as { error }: Next.js replaces the message of anything thrown here on the live site

export async function updateProfile(formData: FormData): Promise<{ error?: string; notice?: string }> {
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SAY.loggedOut };

  const fullName = formData.get("fullName") as string;
  const phone = formData.get("phone") as string;
  const newUsername = (formData.get("username") as string)?.toLowerCase().trim();
  const typedEmail = formData.get("email");
  const newEmail = typedEmail ? parseEmail(typedEmail) : null;
  if (typedEmail && !newEmail) return { error: SAY.emailInvalid };

  // Username availability check if changed
  if (newUsername && newUsername !== (user.user_metadata?.username ?? "")) {
    if (!USERNAME_RE.test(newUsername)) {
      return { error: `${USERNAME_RULE_TEXT}.` };
    }
    // Check every page of users (not just the first 1,000), and if the lookup itself fails don't
    // guess in either direction.
    let match: Awaited<ReturnType<typeof findUserByUsername>>;
    try {
      match = await findUserByUsername(adminClient, newUsername);
    } catch (err) {
      console.error("profile username lookup failed:", err);
      return { error: SAY.usernameUnchecked };
    }
    if (match && match.id !== user.id) return { error: SAY.usernameTaken(newUsername) };
  }

  // Update auth user
  const { error: accountError } = await adminClient.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      full_name: fullName,
      username: newUsername || user.user_metadata?.username,
      phone,
    },
  });

  if (accountError) {
    console.error("profile not saved:", accountError.message);
    return { error: "Your changes didn't save. They're still here, so please try again in a moment." };
  }

  // Update profiles table
  const { error: profileError } = await supabase.from("profiles").update({
    full_name: fullName,
    phone,
    ...(newUsername ? { username: newUsername } : {}),
    updated_at: new Date().toISOString(),
  }).eq("id", user.id);
  if (profileError) {
    console.error("profile row not saved:", profileError.message);
    return { error: "Only some of your changes saved. Please press save again in a moment." };
  }

  revalidatePath("/profile");

  // A new address only takes effect once the link sent to it is confirmed
  if (newEmail && newEmail !== user.email) {
    const asked = await requestEmailChange(user, newEmail);
    return "error" in asked ? { error: `Your other details are saved. ${asked.error}` } : asked;
  }
  return {};
}

export async function changePassword(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SAY.loggedOut };

  const currentPassword = formData.get("currentPassword") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!currentPassword) return { error: "Enter your current password first, so we know it's you." };
  if (newPassword.length < MIN_PASSWORD) return { error: SAY.passwordShort(MIN_PASSWORD) };
  if (newPassword !== confirmPassword) return { error: "Your two new passwords don't match. One of them took a wrong turn, so check them both." };

  // Verify current password by re-authenticating
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email!,
    password: currentPassword,
  });
  // Only this code means a wrong password; anything else (too many tries, no connection) isn't their typing
  if (signInError) return { error: signInError.code === "invalid_credentials" ? "That's not your current password. Check Caps Lock and try again." : "We couldn't check your password just now. Please try again in a few minutes." };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: passwordProblem(error) };
  after(() => sendPasswordChangedEmail(user.email));

  return {};
}
