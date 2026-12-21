import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

// Records a feature-use event from track() (src/lib/analytics.ts) in site_events.
// Sent with navigator.sendBeacon, so the response is never read; it always answers 204.
// Nothing about who sent it is stored: the IP is used only for the rate limit.

const value = z.union([z.string().max(200), z.number().finite(), z.boolean()]);
const schema = z.object({
  event: z.string().regex(/^[a-z][a-z0-9_]{0,49}$/),
  path: z.string().max(200).regex(/^\//).optional(),
  props: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), value)
    .refine((p) => Object.keys(p).length <= 10)
    .optional(),
});

export async function POST(req: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  if (!rateLimit(`event:${getClientIp(req)}`, 60, 60_000).allowed) return done;

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 4_000) return done;
    body = JSON.parse(raw);
  } catch {
    return done;
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return done;
  const { event, path, props } = parsed.data;

  try {
    const admin = await createAdminClient();
    // Query strings can carry search text: keep the path only
    await admin.from("site_events").insert({ event, path: path?.split(/[?#]/)[0] ?? null, props: props ?? {} });
  } catch {
    // a lost event must never show the visitor an error
  }
  return done;
}
