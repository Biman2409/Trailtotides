import { keyDirectory, signingKey } from "@/lib/botIdentity.mjs";

// Our operator bot's public key, for the sites it reads to check its signature against (see /bot)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const key = signingKey();
  if (!key) return new Response("Not set up", { status: 404 });
  const { body, headers } = keyDirectory(key);
  return new Response(body, { headers });
}
