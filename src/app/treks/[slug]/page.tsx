import { difficultyLabel } from "@/lib/ace";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import Breadcrumbs from "@/components/ui/custom/Breadcrumbs";
import AdventureCard from "@/components/ui/custom/AdventureCard";
import SectionTexture from "@/components/ui/custom/SectionTexture";
import TrekListChips from "@/components/ui/custom/TrekListChips";
import { jsonLd } from "@/lib/jsonLd";
import { destinationFacts, altitudeOf, lowestPrice } from "@/lib/destinations";
import { TREK_LISTS, trekListBySlug, listPlace } from "@/lib/trekLists";
import { trekGuideHref } from "@/lib/trekGuides";
import { SITE_URL } from "@/lib/site";
import { inr } from "@/lib/utils";

// "Best treks in January", "for beginners" and the like. The lists are worked out from the
// adventure data; the words are in src/lib/trekLists.ts.

const ORANGE = "#ff5100";
const LINK = "font-semibold underline underline-offset-2";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return TREK_LISTS.map((l) => ({ slug: l.slug }));
}

const factsOf = (list: (typeof TREK_LISTS)[number]) => destinationFacts({ slug: list.slug, name: list.label, adventures: list.treks });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const l = trekListBySlug(slug);
  if (!l) return {};
  const f = factsOf(l);
  const names = l.treks.slice(0, 2).map((a) => a.name).join(", ");
  // Google shows about 160 characters: the longest version that fits
  const lead = `${l.heading}: compare ${f.count} by difficulty, days, height and price`;
  const description = [
    `${lead}, from ${names} and more. What to expect and what to pack.`,
    `${lead}. What to expect, what to pack and who each one suits.`,
    `${lead}.`,
  ].find((d) => d.length <= 160)!;
  const url = `${SITE_URL}/treks/${slug}`;
  const image = l.treks[0].heroImage;
  return {
    title: l.title,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${l.title} — Trail to Tides`, description, url, type: "website", images: [{ url: image, alt: l.heading }] },
    twitter: { card: "summary_large_image", title: `${l.title} — Trail to Tides`, description, images: [image] },
  };
}

export default async function TrekListPage({ params }: Props) {
  const { slug } = await params;
  const l = trekListBySlug(slug);
  if (!l) notFound();
  const f = factsOf(l);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: l.heading,
    url: `${SITE_URL}/treks/${slug}`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: f.count,
      itemListElement: l.treks.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/experiences/${a.slug}`, name: a.name })),
    },
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
      <ScrollToTop />
      <Navbar />

      <section className="relative overflow-hidden pt-24 lg:pt-32 pb-8 px-5 lg:px-8">
        <SectionTexture kind="trail" color={ORANGE} at="85% 20%" />
        <div className="relative max-w-7xl mx-auto">
          <div className="-mx-5 lg:-mx-8 mb-4">
            <Breadcrumbs items={[{ label: "Destinations", href: "/destinations" }, { label: l.heading }]} />
          </div>
          <p className="font-mono text-[11px] font-bold tracking-[0.24em] uppercase mb-4" style={{ color: "var(--accent-ink)" }}>
            {f.count} treks in {listPlace(l.treks)}
          </p>
          <h1 className="text-[2.4rem] sm:text-5xl lg:text-6xl leading-[1.04] max-w-3xl" style={{ color: "var(--text-primary)", textWrap: "balance" }}>
            {l.heading}
          </h1>
          <p className="text-base sm:text-[17px] mt-5 leading-relaxed max-w-2xl" style={{ color: "var(--text-secondary)" }}>{l.intro}</p>
        </div>
      </section>

      <section className="px-5 lg:px-8 pb-10">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-3" style={{ color: "var(--text-primary)" }}>What to expect</h2>
          <ul className="max-w-3xl list-disc pl-5 space-y-2 text-[15px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {l.expect.map((e) => <li key={e}>{e}</li>)}
          </ul>
          {l.notice && (
            <p className="mt-4 max-w-3xl rounded-xl px-4 py-3 text-[14px] leading-relaxed" style={{ background: "rgba(255,81,0,0.07)", border: "1px solid rgba(255,81,0,0.25)", color: "var(--text-primary)" }}>{l.notice}</p>
          )}
          <p className="mt-4 text-[14px]" style={{ color: "var(--text-secondary)" }}>
            Read before you go:{" "}
            {l.guides.map((g, i) => (
              <span key={g.slug}>{i > 0 && ", "}<Link href={`/adventurepedia/${g.slug}`} className={LINK} style={{ color: "var(--accent-ink)" }}>{g.label}</Link></span>
            ))}.
          </p>
        </div>
      </section>

      {/* The facts side by side, each trek linked to its full guide; the cards below go to prices */}
      <section className="px-5 lg:px-8 pb-12">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-4" style={{ color: "var(--text-primary)" }}>Compare them at a glance</h2>
          <div className="overflow-x-auto rounded-2xl" style={{ border: "1px solid var(--border-subtle)", background: "var(--bg-card)" }} tabIndex={0} role="region" aria-label="Treks compared">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr style={{ color: "var(--text-tertiary)" }}>
                  {["Trek", "Difficulty", "Days", "Highest", "Where", "From"].map((h) => <th key={h} scope="col" className="px-4 py-3 text-[12px] font-semibold whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {l.treks.map((a) => (
                  <tr key={a.slug} style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>
                    <th scope="row" className="px-4 py-3 font-semibold min-w-[10rem]"><Link href={trekGuideHref(a.slug)} className="hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-primary)" }}>{a.name}</Link></th>
                    <td className="px-4 py-3">{difficultyLabel(a)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{a.durationRange ?? a.durationDays}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{altitudeOf(a)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{a.state}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{lowestPrice(a) ? inr(lowestPrice(a)) : "Price coming soon"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px]" style={{ color: "var(--text-tertiary)" }}>Tap a name for its full guide. Prices are per person, and what they include differs by operator.</p>
        </div>
      </section>

      <section className="px-5 lg:px-8 pb-12">
        <div className="max-w-7xl mx-auto space-y-10">
          {f.byDifficulty.map(({ level, items }) => (
            <div key={level}>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-4" style={{ color: "var(--text-primary)" }}>
                {level} <span className="font-normal" style={{ color: "var(--text-tertiary)" }}>· {items.length}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {items.map((a) => <AdventureCard key={a.slug} adventure={a} />)}
              </div>
            </div>
          ))}
          <Link href="/matchmaker" className="inline-flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: "var(--accent-ink)" }}>
            Not sure? Find the ones matched to your fitness <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="px-5 lg:px-8 pb-16">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-4" style={{ color: "var(--text-primary)" }}>Treks by month and more</h2>
          <TrekListChips current={slug} />
        </div>
      </section>

      <Footer />
    </div>
  );
}
