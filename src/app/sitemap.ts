import type { MetadataRoute } from "next";
import { adventures } from "@/lib/data";
import { getPublishedStories } from "@/lib/stories";
import { DESTINATIONS } from "@/lib/destinations";
import { TREK_LISTS } from "@/lib/trekLists";
import { GUIDES, GUIDES_UPDATED } from "@/lib/adventurepedia";
import { ACTIVITIES, activityHref } from "@/lib/activityGuides";
import { activityDetail } from "@/lib/activityDetails";
import { trekAdventures } from "@/lib/trekGuides";
import { operatorPages } from "@/lib/operatorPages";
import { ABOUT_PAGE_LIVE } from "@/lib/pageSwitches";
import { SITE_URL } from "@/lib/site";

// Images served from /public need the full address in a sitemap
const abs = (url: string) => (url.startsWith("/") ? `${SITE_URL}${url}` : url);

// Rebuilt hourly so newly published stories show up
export const revalidate = 3600;

// No lastModified on pages whose content isn't dated: stamping every URL with "now" on every
// build teaches Google to ignore the field. Stories and guides carry their real dates. Google ignores
// changeFrequency and priority, but Bing still reads priority.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, priority: 1.0 },
    { url: `${SITE_URL}/explore`, priority: 0.9 },
    { url: `${SITE_URL}/destinations`, priority: 0.9 },
    { url: `${SITE_URL}/map`, priority: 0.8 },
    { url: `${SITE_URL}/matchmaker`, priority: 0.8 },
    { url: `${SITE_URL}/ace`, priority: 0.7 },
    { url: `${SITE_URL}/adventurepedia`, priority: 0.7 },
    { url: `${SITE_URL}/adventurepedia/offline-maps`, priority: 0.5 },
    { url: `${SITE_URL}/adventurepedia/ready`, priority: 0.5 },
    ...GUIDES.filter((g) => !g.custom).map((g) => ({ url: `${SITE_URL}/adventurepedia/${g.slug}`, lastModified: g.updated ?? GUIDES_UPDATED, priority: 0.6 })),
    ...ACTIVITIES.map((a) => ({ url: `${SITE_URL}${activityHref(a)}`, lastModified: activityDetail(a.slug)?.updated ?? GUIDES_UPDATED, priority: 0.6 })),
    { url: `${SITE_URL}/adventurepedia/treks`, priority: 0.7 },
    ...trekAdventures().map((a) => ({ url: `${SITE_URL}/adventurepedia/treks/${a.slug}`, priority: 0.6 })),
    { url: `${SITE_URL}/stories`, priority: 0.8 },
    { url: `${SITE_URL}/operators`, priority: 0.7 },
    ...(ABOUT_PAGE_LIVE ? [{ url: `${SITE_URL}/about`, priority: 0.6 }] : []),
    { url: `${SITE_URL}/contact`, priority: 0.5 },
    { url: `${SITE_URL}/privacy`, priority: 0.2 },
    { url: `${SITE_URL}/bot`, priority: 0.1 },
    { url: `${SITE_URL}/terms`, priority: 0.2 },
  ];

  const destinationPages: MetadataRoute.Sitemap = DESTINATIONS.map((d) => ({
    url: `${SITE_URL}/destinations/${d.slug}`,
    priority: 0.9,
    images: d.adventures.slice(0, 1).map((a) => abs(a.heroImage)),
  }));

  const trekListPages: MetadataRoute.Sitemap = TREK_LISTS.map((l) => ({ url: `${SITE_URL}/treks/${l.slug}`, priority: 0.8 }));

  // An adventure page changes when its operators' prices are re-read, so the newest price check
  // is a real "last modified" date (left out when none is recorded)
  const adventurePages: MetadataRoute.Sitemap = adventures.map((a) => {
    const checked = a.operators.map((o) => o.priceCheckedAt).filter((d): d is string => !!d && !isNaN(Date.parse(d))).sort().pop();
    return {
      url: `${SITE_URL}/experiences/${a.slug}`,
      ...(checked ? { lastModified: checked } : {}),
      priority: 0.8,
      images: [abs(a.heroImage)],
    };
  });

  const stories = await getPublishedStories().catch(() => []);
  const storyPages: MetadataRoute.Sitemap = stories.map((s) => ({
    url: `${SITE_URL}/stories/${s.slug}`,
    lastModified: s.updated_at || s.created_at || s.date,
    priority: 0.7,
  }));

  const operatorPageUrls: MetadataRoute.Sitemap = operatorPages().map((o) => ({
    url: `${SITE_URL}/operators/${o.slug}`,
    priority: 0.6,
  }));

  return [...staticPages, ...destinationPages, ...trekListPages, ...adventurePages, ...operatorPageUrls, ...storyPages];
}
