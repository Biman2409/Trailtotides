import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Keeps signed-in people signed in: refreshes their Supabase session on the way to the page.
// The matcher below runs it only for requests that carry a session cookie, because running it for
// every visitor and bot took nearly half of the site's Vercel CPU time (Dec 2026).
// Keeping filtered listing pages out of the index is done by the headers in next.config.ts.
export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  await supabase.auth.getUser();

  return supabaseResponse;
}

// Next.js reads this at build time, so it has to be written out in full: no variables. The cookie is
// named after the Supabase project (the first part of NEXT_PUBLIC_SUPABASE_URL); a long session is
// split into .0, .1 and so on. If the project ever changes, change the names here too, or people get
// signed out after an hour: tests/middleware.test.ts checks them against .env.local.
export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|api/event|api/csp-report|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json|gpx)$).*)",
      has: [{ type: "cookie", key: "sb-eylgddhfxzxwovcodihx-auth-token" }],
    },
    {
      source: "/((?!_next/static|_next/image|api/event|api/csp-report|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json|gpx)$).*)",
      has: [{ type: "cookie", key: "sb-eylgddhfxzxwovcodihx-auth-token.0" }],
    },
  ],
};
