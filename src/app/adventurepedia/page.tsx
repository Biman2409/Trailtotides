import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { GUIDES, TOPICS, guideBySlug, guideHref, readMinutes } from "@/lib/adventurepedia";
import { trekAdventures } from "@/lib/trekGuides";
import { ACTIVITIES, ELEMENTS, activityHref } from "@/lib/activityGuides";
import { adventures } from "@/lib/data";
import { CollectionLd } from "./article";
import Library, { type ActivityTile, type GuideCard, type PathPhase, type TrekTile } from "./Library";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Trekking and Adventure Guides for India",
  description: "Guides to every adventure in India, from trekking and rafting to diving and skiing, a guide to every trek, and the essentials: altitude, weather, fitness, permits.",
  alternates: { canonical: `${SITE_URL}/adventurepedia` },
  openGraph: { title: "Adventurepedia — Trail to Tides", url: `${SITE_URL}/adventurepedia`, type: "website", images: [DEFAULT_OG_IMAGE] },
};

/** What to read before a first big trek, in the order it's useful, and why each one matters */
const PATH: { phase: string; when: string; steps: { slug: string; why: string }[] }[] = [
  { phase: "Pick your trip", when: "2 to 3 months before", steps: [
    { slug: "choosing-your-trek", why: "What makes a trek hard, and how to read an itinerary" },
    { slug: "choosing-a-season", why: "Months that suit the place and the adventure" },
    { slug: "choosing-an-operator", why: "The questions that separate safe from cheap" },
    { slug: "permits-and-documents", why: "ID, forest and border permits, and local bans" },
  ] },
  { phase: "Get ready", when: "The 8 weeks before", steps: [
    { slug: "getting-fit", why: "An 8-week plan, and a benchmark for each grade" },
    { slug: "boots-and-feet", why: "Buy them early and break them in" },
    { slug: "what-to-pack", why: "Layers, day pack and what operators provide" },
    { slug: "insurance-and-emergencies", why: "Cover that works, and how rescue happens" },
  ] },
  { phase: "Know before you go", when: "The last 2 weeks", steps: [
    { slug: "altitude-sickness", why: "The ascent rules, the signs, and what to do" },
    { slug: "mountain-weather", why: "Forecasts, warnings and lightning" },
    { slug: "offline-maps", why: "Put the trail on your phone before you lose signal" },
    { slug: "camp-life", why: "Tents, food, toilets and sleeping warm" },
  ] },
];

export default function AdventurepediaPage() {
  // Cards get only what they show; search gets each section as plain text (no markup or tables)
  const guides: GuideCard[] = GUIDES.map((g) => ({
    slug: g.slug, title: g.title, short: g.short, summary: g.summary, topic: g.topic, icon: g.icon,
    featured: !!g.featured, minutes: g.custom ? 12 : readMinutes(g), sections: g.sections.length,
  }));
  const path: PathPhase[] = PATH.map(({ phase, when, steps }) => ({
    phase, when,
    steps: steps.map(({ slug, why }) => {
      const g = guideBySlug(slug)!;
      return { href: guideHref(g), title: g.short, why, minutes: g.custom ? 12 : readMinutes(g) };
    }),
  }));
  const allTreks = trekAdventures();
  // India first (this is a guide to adventure in India), then editor's picks, then featured treks
  const featured: TrekTile[] = [...allTreks]
    .sort((a, b) => Number(a.state === "Nepal") - Number(b.state === "Nepal") || Number(!!b.editorChoice) - Number(!!a.editorChoice) || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name, "en"))
    .slice(0, 4)
    .map((a) => ({ slug: a.slug, name: a.name, state: a.state, days: a.durationDays, image: a.heroImage }));
  const activities: ActivityTile[] = ACTIVITIES.map((a) => ({ slug: a.slug, type: a.type, element: a.element, count: adventures.filter((x) => x.type === a.type).length }));

  return (
    <div className="min-h-screen">
      <CollectionLd name="Adventurepedia" description={metadata.description!} path="/adventurepedia"
        items={[...GUIDES.map((g) => ({ name: g.title, path: guideHref(g) })), ...ACTIVITIES.map((a) => ({ name: `${a.type} in India`, path: activityHref(a) }))]} />
      <Navbar />
      <main className="pt-24 lg:pt-28 pb-20">
        <Library guides={guides} topics={TOPICS.map(({ id, label, blurb }) => ({ id, label, blurb }))} treks={{ count: allTreks.length, featured }} activities={activities} elements={ELEMENTS} path={path} />
      </main>
      <Footer />
    </div>
  );
}
