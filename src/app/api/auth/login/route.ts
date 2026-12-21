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
      { error: "Too many login attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter your email or username and password." }, { status: 400 });
  const { identifier, password } = parsed.data;

  // Resolve username → email
  let email = identifier;
  if (!email.includes("@")) {
    const adminClient = createAdminClient();
    try {
      const match = await findUserByUsername(adminClient, email);
      if (!match?.email) {
        return NextResponse.json({ error: "No account found with that username." }, { status: 400 });
      }
      email = match.email;
    } catch (err) {
      console.error("login username lookup failed:", err);
      return NextResponse.json({ error: "Could not sign in right now" }, { status: 500 });
    }
  }

  // Call Supabase token endpoint directly
  const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY },
    body: JSON.stringify({ email, password }),
  });
  const tokenData = await tokenRes.json();

  // Accounts must verify their email before they can sign in. Supabase says so itself when
  // "Confirm email" is on; the email_confirmed_at check covers it either way.
  const unverified = tokenData.error_code === "email_not_confirmed"
    || (tokenRes.ok && !tokenData.user?.email_confirmed_at);
  if (unverified) {
    return NextResponse.json(
      { error: "Verify your email to sign in. Check your inbox for the link.", unverified: true, email },
      { status: 403 }
    );
  }

  if (!tokenRes.ok || tokenData.error) {
    return NextResponse.json(
      { error: tokenData.error_description || tokenData.error || "Invalid credentials" },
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
