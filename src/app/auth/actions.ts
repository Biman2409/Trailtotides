"use server";

import { MIN_PASSWORD } from "@/lib/password";
import { SAY, passwordProblem } from "@/lib/messages";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { after } from "next/server";
import { sendPasswordChangedEmail, sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email";
import { callbackLink, safeNext } from "@/lib/authLinks";
import { rateLimit } from "@/lib/rateLimit";
import { findUserByUsername } from "@/lib/resolveUsername";
import { USERNAME_RE, USERNAME_RULE_TEXT } from "@/lib/username";

const firstName = (full: string) => full.trim().split(/\s+/)[0] || "explorer";

/** Per-IP limit for actions that send email, so a form can't be used to spam inboxes */
async function emailLimit(kind: string) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return rateLimit(`${kind}:${ip}`, 5, 15 * 60 * 1000).allowed;
}

export async function signUp(formData: FormData): Promise<ActionResult> {
  const adminClient = createAdminClient();

  const full_name = formData.get("full_name") as string;
  const username = (formData.get("username") as string).toLowerCase().trim();
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const country_code = formData.get("country_code") as string;
  // Optional: saved only when they typed a number
  const phone_number = String(formData.get("phone") ?? "").replace(/\s+/g, "");
  const phone = phone_number ? `${country_code}${phone_number}` : null;
  const avatar_id_raw = formData.get("avatar_id");
  const avatar_id = avatar_id_raw ? Number(avatar_id_raw) : null;

  // Same rule as a password reset
  if (!password || password.length < MIN_PASSWORD) {
    return { error: SAY.passwordShort(MIN_PASSWORD) };
  }

  // Same rule the availability check and the profile page use
  if (!USERNAME_RE.test(username)) {
    return { error: `${USERNAME_RULE_TEXT}.` };
  }

  // Check username uniqueness across every page of users; if the lookup fails, don't guess
  let taken: boolean;
  try {
    taken = (await findUserByUsername(adminClient, username)) !== null;
  } catch (err) {
    console.error("signup username lookup failed:", err);
    return { error: SAY.usernameUnchecked };
  }
  if (taken) {
    return { error: SAY.usernameTaken(username) };
  }

  if (!(await emailLimit("signup"))) return { error: SAY.tooManySignUps };
  const next = safeNext(formData.get("next") as string | null, "/");

  // Creates the account unconfirmed and gives us its one-time verification token. Login is
  // refused until the emailed link is opened (see /api/auth/login).
  const { data, error: signUpError } = await adminClient.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: { data: { full_name, username, ...(phone ? { phone } : {}), ...(avatar_id !== null ? { avatar_id } : {}) } },
  });

  if (signUpError || !data?.properties?.hashed_token) {
    if (signUpError && /already|registered|exists/i.test(signUpError.message)) {
      return { error: SAY.emailTaken };
    }
    if (signUpError?.code === "weak_password") return { error: SAY.passwordWeak };
    if (signUpError?.code === "email_address_invalid" || signUpError?.code === "validation_failed") return { error: SAY.emailInvalid };
    console.error("sign-up failed:", signUpError?.message);
    return { error: "We couldn't create your account just now. Please try again in a moment." };
  }

  // Profiles start open to members. Asking for a private one and not getting it isn't acceptable, so the sign-up stops there.
  if (formData.get("private_profile") === "on") {
    const { error } = await adminClient.from("member_privacy").upsert({ user_id: data.user.id, visibility: "private" }, { onConflict: "user_id" });
    if (error) {
      console.error("sign-up privacy:", error.message);
      await adminClient.auth.admin.deleteUser(data.user.id);
      return { error: "We couldn't create your account just now. Please try again in a moment." };
    }
  }

  const link = await callbackLink(data.properties.hashed_token, "signup", next);
  const sent = await sendVerificationEmail(email, link, firstName(full_name));
  if ("error" in sent) {
    // Don't leave an account nobody can verify: remove it so they can simply try again
    console.error("verification email failed:", sent.error);
    await adminClient.auth.admin.deleteUser(data.user.id);
    return { error: SAY.emailNotSent };
  }

  return { success: "Check your inbox", email };
}

/** Login says an account isn't verified yet: send a fresh link (works once, like the first) */
export async function resendVerification(email: string, next?: string) {
  const generic = { success: "If that account still needs verifying, a new link is on its way." };
  if (!email || !(await emailLimit("verify"))) return generic;

  const adminClient = createAdminClient();
  // A magic link for an unverified account verifies it when opened
  const { data, error } = await adminClient.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data?.properties?.hashed_token || data.user.email_confirmed_at) return generic;

  const link = await callbackLink(data.properties.hashed_token, "magiclink", safeNext(next, "/"));
  const sent = await sendVerificationEmail(email, link, firstName(String(data.user.user_metadata?.full_name ?? "")), data.user.user_metadata?.role === "operator");
  if ("error" in sent) console.error("verification resend failed:", sent.error);
  return generic;
}


type ActionResult = { success?: string; error?: string; expired?: boolean; email?: string };

export async function resetPassword(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  // Same answer whether or not there's an account, so the form can't be used to check emails
  const success = { success: "If there's an account for that email, a reset link is on its way. It works for 1 hour, so there's time for a chai first." };
  if (!email) return { error: "Enter your email, so we know where to send the link." };
  if (!(await emailLimit("reset"))) return { error: SAY.slowDown };

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.auth.admin.generateLink({ type: "recovery", email });
  if (error || !data?.properties?.hashed_token) return success;

  const link = await callbackLink(data.properties.hashed_token, "recovery", "/auth/reset-password");
  const sent = await sendPasswordResetEmail(email, link);
  if ("error" in sent) {
    console.error("password reset email failed:", sent.error);
    return { error: "We couldn't send the reset email just now. Please try again in a moment." };
  }
  return success;
}

export async function updatePassword(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const password = formData.get("password") as string;

  if (!password || password.length < MIN_PASSWORD) return { error: SAY.passwordShort(MIN_PASSWORD) };

  // The reset link signed them in; without that session the link was old or already used
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "This reset link has expired or was already used. Ask for a fresh one.", expired: true };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: passwordProblem(error) };
  }
  after(() => sendPasswordChangedEmail(user.email));

  return { success: "New password saved, and you're logged in." };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
