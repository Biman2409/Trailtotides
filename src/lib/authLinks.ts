import { headers } from "next/headers";
import { safeNext } from "@/lib/safeNext";
import type { EmailOtpType } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";

// Links in verification and password-reset emails. They point at our own /auth/callback with
// a one-time token_hash, which the callback exchanges for a session on the server.
//
// In production the links always use the real site address. Building them from the request's
// Host header would let a forged request plant someone else's domain in the email.

// SITE_URL in the environment can point a preview deployment at its own address
const EMAIL_LINK_ORIGIN = process.env.SITE_URL || SITE_URL;

async function siteOrigin(): Promise<string> {
  if (process.env.NODE_ENV === "production") return EMAIL_LINK_ORIGIN;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  return `${host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https"}://${host}`;
}

/** Only same-site paths, so a link can't bounce someone to another site (lives in @/lib/safeNext) */
export { safeNext };

/** Confirms a new address (lib/emailChange.ts) */
export async function emailChangeLink(token: string) {
  const url = new URL("/auth/change-email", await siteOrigin());
  url.searchParams.set("token", token);
  return url.toString();
}

export async function callbackLink(hashedToken: string, type: EmailOtpType, next?: string) {
  const url = new URL("/auth/callback", await siteOrigin());
  url.searchParams.set("token_hash", hashedToken);
  url.searchParams.set("type", type);
  if (next) url.searchParams.set("next", safeNext(next));
  return url.toString();
}
