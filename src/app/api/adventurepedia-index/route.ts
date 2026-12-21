import { searchIndex } from "@/lib/adventurepedia";
import { activitySearchIndex } from "@/lib/activityGuides";
import { trekSearchIndex } from "@/lib/trekGuides";

// Adventurepedia's full-text search index: every section of every guide as plain text. The hub
// fetches it the first time someone searches, instead of carrying ~500 kB of it in the page.
// Built once at build time; the guides only change with a deploy.
export const dynamic = "force-static";

export function GET() {
  return Response.json([...searchIndex(), ...activitySearchIndex(), ...trekSearchIndex()], {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
