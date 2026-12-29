import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/server";
import { findUserByUsername } from "@/lib/resolveUsername";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { z } from "zod";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  const { allowed, retryAfterMs } = rateLimit(`login:${getClientIp(request)}`, 10, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "That's a lot of tries in a row. Take a breather, then try again in a minute." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter your username or email, and your password." }, { status: 400 });
  const { identifier, password } = parsed.data;

  // Resolve username → email
  let email = identifier;
  if (!email.includes("@")) {
    const adminClient = createAdminClient();
    try {
      const match = await findUserByUsername(adminClient, email);
      if (!match?.email) {
        return NextResponse.json({ error: "Nobody on the trail goes by that username. Check the spelling, or log in with your email." }, { status: 400 });
      }
      email = match.email;
    } catch (err) {
      console.error("login username lookup failed:", err);
      return NextResponse.json({ error: "We couldn't log you in just now. That's on us, not your password. Please try again in a moment." }, { status: 500 });
    }
  }

  // Call Supabase token endpoint directly
  const wrongTurn = () => NextResponse.json({ error: "We couldn't log you in just now. That's on us, not your password. Please try again in a moment." }, { status: 503 });
  const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY },
    body: JSON.stringify({ email, password }),
  }).catch(() => null);
  const tokenData = await tokenRes?.json().catch(() => null);
  if (!tokenRes || !tokenData) return wrongTurn();

  // Accounts must verify their email before they can sign in. Supabase says so itself when
  // "Confirm email" is on; the email_confirmed_at check covers it either way.
  const unverified = tokenData.error_code === "email_not_confirmed"
    || (tokenRes.ok && !tokenData.user?.email_confirmed_at);
  if (unverified) {
    return NextResponse.json(
      { error: "One step left: open the link we emailed you to verify your address, then log in.", unverified: true, email },
      { status: 403 }
    );
  }

  if (!tokenRes.ok || tokenData.error) {
    if (tokenRes.status === 429) return NextResponse.json({ error: "That's a lot of tries in a row. Take a breather, then try again in a few minutes." }, { status: 429 });
    if (tokenRes.status >= 500) { console.error("login failed:", tokenRes.status, tokenData); return wrongTurn(); }
    // The same words whether the account or the password is wrong, so nobody can test which emails have one
    return NextResponse.json(
      { error: "That login and password don't match. Check for typos and Caps Lock, or tap Forgot? below for a new password." },
      { status: 401 }
    );
  }

  const response = NextResponse.json({ ok: true });

  // Use createServerClient to set properly formatted base64url cookies
  const supabase = createServerClient(SUPABASE_URL, ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  await supabase.auth.setSession({
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
  });

  return response;
}
