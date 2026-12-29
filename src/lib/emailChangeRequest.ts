import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { emailChangeLink } from "@/lib/authLinks";
import { sendEmailChangeEmail } from "@/lib/email";
import { makeEmailChangeToken } from "@/lib/emailChange";
import { rateLimitShared } from "@/lib/rateLimit";

const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** An address as typed, tidied, or null when it isn't one */
export const parseEmail = (raw: unknown): string | null => emailSchema.safeParse(raw).data ?? null;

/** Emails a confirmation link to the new address. The account's own address doesn't change here. */
export async function requestEmailChange(user: User, to: string): Promise<{ notice: string } | { error: string }> {
  const { allowed } = await rateLimitShared(`email-change:${user.id}`, 5, 15 * 60 * 1000);
  if (!allowed) return { error: "That's a lot of email changes in a row. Please try again in a few minutes." };

  const token = makeEmailChangeToken({ userId: user.id, from: user.email ?? "", to }, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const sent = await sendEmailChangeEmail(to, await emailChangeLink(token));
  if ("error" in sent) {
    console.error("email change link failed:", sent.error);
    return { error: `We couldn't send a confirmation link to ${to}, so your email hasn't changed. Please try again in a moment.` };
  }
  return { notice: `We've sent a link to ${to}. Open it to confirm. Until then your email stays ${user.email}.` };
}
