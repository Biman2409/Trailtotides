import { kmAway, metresOf } from "@/lib/utils";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { type OperatorCardData } from "./OperatorCard";
import { QUOTE_REQUESTS } from "@/lib/features";
import { ArrowRight, Star } from "lucide-react";
import GradingPill from "@/components/ui/custom/GradingPill";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import { adventures } from "@/lib/data";
import Pill from "@/components/ui/custom/Pill";
import ACEProfileSection from "./ACEProfileSection";
import RadarPeek from "./RadarPeek";
import GuidesForTrek from "./GuidesForTrek";
import HeroActions from "./HeroActions";
import { createAdminClient } from "@/lib/supabase/server";
import { getACE, computeDifficulty, difficultyLabel, isEstimated, ESTIMATE_NOTE } from "@/lib/ace";
import type { Adventure } from "@/lib/data";
import { HERO_SIZES, photoBlur } from "@/lib/photoBlur";
import { getApprovedOperatorsForAdventure } from "@/app/auth/operator-actions";
import MobileBookBar from "./MobileBookBar";
import AccordionSection from "./AccordionSection";
import TrailCompany from "./TrailCompany";
import StatsStrip from "./StatsStrip";
import CommunityCards from "./CommunityCards";
import PackingList from "./PackingList";
import HazardBadges from "./HazardBadges";
import SimilarTabs from "./SimilarTabs";
import { Emphasis, stripEmphasis } from "@/lib/emphasis";
import MedicalCautionNote from "./MedicalCautionNote";
import ExploreBackLink from "./ExploreBackLink";
import ScreenOnly from "@/components/ui/custom/ScreenOnly";
import { getTrail } from "@/lib/trails";
import NearbyAdventuresMap from "./NearbyAdventuresMap";
import BookingSidebarCard from "./BookingSidebarCard";
import StickySidebar from "./StickySidebar";
import { haversineKm } from "@/lib/geo";
import { shortDate } from "@/lib/operatorCompare";
import { sortOps, leadPrice, priceNote, totalOf } from "@/lib/operatorRank";
import { destinationFor, lowestPrice } from "@/lib/destinations";
import { SITE_URL, absoluteUrl, routeLabel, experienceTitle, experienceDescription, experienceFaq, faqStructuredData } from "@/lib/seo";
import { jsonLd } from "@/lib/jsonLd";
import { breadcrumbStructuredData } from "@/components/ui/custom/Breadcrumbs";
import FitLists from "./FitLists";
import { getSeasonUrgency } from "@/lib/seasonUrgency";
import { parsePrice } from "@/lib/price";
import { getNextDeparture, firstBookableDate } from "@/lib/nextDeparture";
import SectionNav from "./SectionNav";
import { hasTrekGuide } from "@/lib/trekGuides";
import operatorOffers from "@/lib/operatorOffers.json";
import type { OperatorOffer } from "@/lib/operatorOffer";
import { departuresOf, todayInIndia } from "@/lib/operatorPages";
import type { Departure } from "./DepartureCalendar";
import LiveBooking from "./LiveBooking";
import { LIVE_OPERATOR } from "@/lib/liveOperator";
import { textOf } from "@/lib/adventureText";

// The page's body copy is small and calm, so its secondary and tertiary tones are
// raised (from 60% / 35% of the text colour) to keep it easy to read in both themes
const READABLE_TONES = {
  "--text-secondary": "color-mix(in srgb, var(--text-primary) 80%, transparent)",
  "--text-tertiary": "color-mix(in srgb, var(--text-primary) 58%, transparent)",
} as CSSProperties;

/** Real traveller reviews a trek needs before its rating shows in the hero */
const MIN_REVIEWS_FOR_RATING = 5;

const DIFFICULTY_LEVEL: Record<string, number> = { Easy: 1, Moderate: 2, Hard: 3, Advanced: 4, Extreme: 5 };
// Easier-alternative suggestions: furthest we'll look, and how many km of extra
// travel one additional difficulty tier dropped is "worth" when ranking.
const EASIER_MAX_KM = 1000;
const EASIER_TIER_KM = 400;

interface Props {
  params: Promise<{ slug: string }>;
}

// One tab's worth of cards in the Similar Adventures row
function RelatedRow({ items, exploreHref, exploreLabel, pillMode = "type", meta }: { items: Adventure[]; exploreHref?: string; exploreLabel?: string; pillMode?: "type" | "region"; meta?: (a: Adventure) => string }) {
  return (
    <div>
      <div className="flex gap-4 overflow-x-auto pb-3 -mx-2 px-2 snap-x snap-mandatory no-scrollbar lg:grid lg:grid-cols-6 lg:overflow-visible lg:mx-0 lg:px-0">
        {items.map((a) => {
          const diff = difficultyLabel(a);
          return (
            <Link key={a.id} href={`/experiences/${a.slug}`} className="group relative flex flex-col rounded-2xl overflow-hidden flex-none w-56 lg:w-auto snap-start transition-all duration-300 hover:-translate-y-1" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
              <div className="relative h-28 shrink-0 overflow-hidden">
                <Image src={a.heroImage} alt={a.name} fill sizes="224px" loading="lazy" className="object-cover transition-transform duration-700 group-hover:scale-105" style={{ objectFit: "cover" }} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10">
                  {pillMode === "type"
                    ? <Pill type="type" value={a.type} clickable={false} />
                    : <Pill type="subRegion" value={a.state} clickable={false} />
                  }
                </div>
              </div>
              <div className="p-2.5 h-16 flex flex-col justify-between">
                <h3 className="font-semibold text-[13px] leading-snug group-hover:text-[#ff5100] transition-colors line-clamp-2" style={{ color: "var(--text-primary)" }}>{a.name}</h3>
                <div className="flex items-center gap-1.5 text-[12px]" style={{ color: "var(--text-tertiary)" }}>
                  <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>{diff}</span>
                  <span style={{ color: "var(--text-muted)" }}>·</span>
                  <span>{meta ? meta(a) : a.durationDays}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      {exploreHref && (
        <Link href={exploreHref} className="inline-flex items-center gap-1.5 min-h-11 text-xs font-medium hover:text-[#ff5100] transition-colors group" style={{ color: "var(--text-tertiary)" }}>
          {exploreLabel ?? "Explore all"}
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      )}
    </div>
  );
}

export async function generateStaticParams() {
  return adventures.map((a) => ({ slug: a.slug }));
}

// Static HTML, rebuilt at most every 6 hours so past start dates drop off. Approving or changing an
// operator listing, and adding or deleting a review, each refresh the page right away. Everything per visitor (sign-in, health notes, the Explore page they came from)
// is read in the browser, so Google and every visitor get the cached page.
export const revalidate = 21600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const adventure = adventures.find((a) => a.slug === slug);
  if (!adventure) return {};
  const difficulty = computeDifficulty(getACE(adventure));
  const title = experienceTitle(adventure);
  const description = experienceDescription(adventure, { priceFrom: lowestPrice(adventure) });
  const label = routeLabel(adventure);
  return {
    title,
    description,
    keywords: [
      adventure.name,
      adventure.type,
      adventure.state,
      "adventure India",
      "trekking India",
      difficulty,
      ...(adventure.tags ?? []),
    ],
    openGraph: {
      title: `${label} — Trail to Tides`,
      description,
      url: `${SITE_URL}/experiences/${slug}`,
      images: [{ url: adventure.heroImage, width: 1200, height: 630, alt: adventure.name }],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${label} — Trail to Tides`,
      description,
      images: [adventure.heroImage],
    },
    alternates: { canonical: `${SITE_URL}/experiences/${slug}` },
  };
}

export default async function ExperiencePage({ params }: Props) {
  const { slug } = await params;
  const adventure = adventures.find((a) => a.slug === slug);
  if (!adventure) notFound();
  const adventureText = textOf(adventure.slug);

  // Merge approved operator submissions (de-dupe by name)
  const approvedOps = await getApprovedOperatorsForAdventure(slug);
  const existingNames = new Set(adventure.operators.map((o) => o.name.toLowerCase()));
  const newOps = approvedOps.filter((o) => !existingNames.has(o.name.toLowerCase()));
  // Each operator's offer for this trek (fee with GST, dates, inclusions, extras), when we have it
  const offers = (operatorOffers as Record<string, Record<string, OperatorOffer>>)[slug] ?? {};
  const allOperators: OperatorCardData[] = [...adventure.operators, ...newOps].map((o) => (offers[o.name] ? { ...o, offer: offers[o.name] } : o));

  const ace = getACE(adventure);
  const difficulty = computeDifficulty(ace);
  const altM = metresOf(adventure.altitude);
  const showAltitudeWarning = ace.altitude >= 4;
  // On foot, level 4 is already a ledge, a steep snow slope or a rope; on a bike the road itself is the warning
  const showFatalFallWarning = ace.focus >= (["Trekking", "Mountaineering"].includes(adventure.type) ? 4 : 5);
  const showExtremeIsolationWarning = ace.nerve >= 5;
  const showTechnicalWarning = ace.strength >= 5 || ace.agility >= 5;
  const showPhysicalExhaustionWarning = ace.stamina >= 5 || ace.power >= 5;
  const showWaterWarning = ace.water >= 3;
  // The same hazards the badges show, for the collapsed Safety section's one-line summary
  const hazards = [
    showAltitudeWarning && "Altitude sickness",
    showPhysicalExhaustionWarning && "Exhaustion",
    showFatalFallWarning && "Fall risk",
    showTechnicalWarning && "Technical terrain",
    showExtremeIsolationWarning && "Remote area",
    showWaterWarning && "Open water",
  ].filter((h): h is string => !!h);

  // The trek's own rating, from real traveller reviews only (never the seed reviews), and only
  // once there are enough of them to mean something. Until then the hero shows no rating.
  const supabase = createAdminClient();
  const { data: dbReviews } = await supabase.from("reviews").select("id, rating").eq("adventure_slug", slug);
  const reviewRatings = (dbReviews ?? []).map((r) => r.rating as number).filter((n) => Number.isFinite(n));
  const travellerRating = reviewRatings.length >= MIN_REVIEWS_FOR_RATING
    ? { avg: reviewRatings.reduce((a, b) => a + b, 0) / reviewRatings.length, count: reviewRatings.length }
    : null;


  const destination = destinationFor(adventure);
  const trail = getTrail(slug);
  // Most alike first: the same activity, then the closest grade, then the nearest. Taking the
  // first six in catalogue order put a 12-day Hard bike ride at the top of an easy overnight trek.
  const ownLevel = DIFFICULTY_LEVEL[difficulty] ?? 1;
  const likeness = (a: Adventure) => ({
    a,
    type: a.type === adventure.type ? 0 : 1,
    grade: Math.abs((DIFFICULTY_LEVEL[computeDifficulty(getACE(a))] ?? 1) - ownLevel),
    km: haversineKm(adventure.lat, adventure.lng, a.lat, a.lng),
  });
  const mostAlike = (x: ReturnType<typeof likeness>, y: ReturnType<typeof likeness>) => x.type - y.type || x.grade - y.grade || x.km - y.km;
  const relatedByState = adventures
    .filter((a) => a.id !== adventure.id && a.state === adventure.state)
    .map(likeness).sort(mostAlike).slice(0, 6).map((x) => x.a);
  const relatedByStateIds = new Set(relatedByState.map((a) => a.id));
  const relatedByType = adventures
    .filter((a) => a.id !== adventure.id && a.type === adventure.type && !relatedByStateIds.has(a.id))
    .map(likeness).sort(mostAlike).slice(0, 6).map((x) => x.a);

  const nearbyAdventures = adventures
    .filter((a) => a.id !== adventure.id)
    .map((a) => ({ adventure: a, km: haversineKm(adventure.lat, adventure.lng, a.lat, a.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 6)
    .map(({ adventure: a }) => a);

  // Featured operator = the top of the Where to book list (lowest full trip price), so the sidebar
  // and the mobile Book bar name the same operator and the same number as the list below them
  const featuredOp = allOperators.length > 0 ? sortOps(allOperators)[0] : undefined;
  const lead = featuredOp ? leadPrice(featuredOp) : undefined;
  const season = getSeasonUrgency(adventure.bestMonths);
  // Every start date we know, from operators' own pages and their listings here, one per operator per day
  const departures: Departure[] = allOperators.flatMap((o) => departuresOf(o));
  const todayIso = todayInIndia();
  // Departures sooner than this can't really be booked, so they aren't counted or offered
  const bookableFrom = firstBookableDate();
  // The earliest start date, with whose it is when that isn't the operator named beside the price
  const firstDeparture = departures.filter((d) => d.date >= bookableFrom).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextDate = getNextDeparture(departures.map((d) => d.date));
  const nextDeparture = nextDate && firstDeparture && featuredOp && firstDeparture.operator !== featuredOp.name && allOperators.length > 1
    ? `${nextDate} with ${firstDeparture.operator}`
    : nextDate;
  // "Season opens in 3 weeks" beside a departure next week reads as a contradiction: operators
  // run before our best months, so the note only shows when no one has dates before it opens
  const seasonUrgency = season?.kind === "upcoming" && firstDeparture
    && new Date(firstDeparture.date).getTime() < Date.now() + season.weeksUntil * 7 * 86400000
    ? null : season;

  const currentDifficultyLevel = DIFFICULTY_LEVEL[difficulty] ?? 1;
  // The grade most operators give it ("Easy to moderate"), when that differs from ours
  const operatorGrade = (() => {
    const counts = new Map<string, number>();
    for (const o of allOperators) {
      const raw = o.offer?.difficulty?.split(/[·(|]/)[0].trim();
      if (!raw) continue;
      const g = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    return top && !top.toLowerCase().includes(difficulty.toLowerCase()) && top.length <= 24 ? top : undefined;
  })();
  // Hard and above: the safety notes open on desktop instead of hiding behind a tap
  const safetyOpen = currentDifficultyLevel >= 3;
  // "A bit easier" = the same activity, a lower difficulty tier, reachable from
  // roughly the same base. A different activity (trek → bike ride) isn't a real
  // alternative, so it's excluded. Ranking weighs each extra tier dropped like
  // ~400 km of extra travel, so a one-step-easier trek next door beats both a
  // much easier one and a one-step-easier one across the country.
  const easierAlternatives = currentDifficultyLevel >= 3
    ? adventures
        .filter((a) => a.id !== adventure.id && a.type === adventure.type)
        .map((a) => {
          const aDifficulty = computeDifficulty(getACE(a));
          return {
            adventure: a,
            difficulty: aDifficulty,
            level: DIFFICULTY_LEVEL[aDifficulty] ?? 1,
            km: haversineKm(adventure.lat, adventure.lng, a.lat, a.lng),
          };
        })
        .filter((c) => c.level < currentDifficultyLevel && c.km <= EASIER_MAX_KM)
        .sort((x, y) =>
          ((currentDifficultyLevel - x.level - 1) * EASIER_TIER_KM + x.km) -
          ((currentDifficultyLevel - y.level - 1) * EASIER_TIER_KM + y.km)
        )
        .slice(0, 6)
    : [];
  const easierKm = new Map(easierAlternatives.map((e) => [e.adventure.id, e.km]));

  // Easier goes last: it's often a single card, and the "see easier" hint in
  // Is This For You? opens it directly anyway
  const similarTabs = [
    ...(relatedByState.length > 0 ? [{
      key: "state", label: `In ${adventure.state}`,
      content: <RelatedRow items={relatedByState} pillMode="type" exploreHref={destination ? `/destinations/${destination.slug}` : `/explore?subRegion=${encodeURIComponent(adventure.state)}`} exploreLabel={`All of ${destination?.name ?? adventure.state}`} />,
    }] : []),
    ...(relatedByType.length > 0 ? [{
      key: "type", label: `More ${adventure.type}`,
      content: <RelatedRow items={relatedByType} pillMode="region" exploreHref={`/explore?type=${encodeURIComponent(adventure.type)}`} exploreLabel={`All ${adventure.type}`} />,
    }] : []),
    ...(easierAlternatives.length > 0 ? [{
      key: "easier", label: "Easier",
      content: <RelatedRow items={easierAlternatives.map((e) => e.adventure)} pillMode="region" meta={(a) => kmAway(easierKm.get(a.id) ?? 0)} />,
    }] : []),
  ];

  const faqs = hasTrekGuide(adventure) ? [] : experienceFaq(adventure, { difficulty, priceFrom: lead ? parsePrice(lead.price) : undefined, operatorCount: allOperators.length });

  // The same prices the page shows (full trip when known), so search results match the page
  const operatorPrices = allOperators.map((o) => Math.round(totalOf(o))).filter((p) => Number.isFinite(p) && p > 0);

  // Structured data needs full URLs; some heroes live in /public
  const absoluteImage = absoluteUrl(adventure.heroImage);
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "TouristAttraction",
      name: adventure.name,
      description: stripEmphasis(adventure.description ?? adventure.tagline ?? `${adventure.type} in ${adventure.state}.`),
      url: `${SITE_URL}/experiences/${slug}`,
      image: absoluteImage,
      touristType: adventure.type,
      geo: {
        "@type": "GeoCoordinates",
        latitude: adventure.lat,
        longitude: adventure.lng,
      },
      address: {
        "@type": "PostalAddress",
        addressRegion: adventure.state,
        addressCountry: adventure.state === "Nepal" ? "NP" : "IN",
      },
      additionalProperty: [
        { "@type": "PropertyValue", name: "Duration", value: adventure.durationDays },
        { "@type": "PropertyValue", name: "Difficulty", value: difficultyLabel(adventure) },
        { "@type": "PropertyValue", name: "Type", value: adventure.type },
        ...(adventure.altitude ? [{ "@type": "PropertyValue", name: "Max Altitude", value: adventure.altitude }] : []),
        ...(adventure.bestSeason ? [{ "@type": "PropertyValue", name: "Best Season", value: adventure.bestSeason }] : []),
      ],
      isAccessibleForFree: false,
      provider: {
        "@type": "Organization",
        name: "Trail to Tides",
        url: SITE_URL,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: adventure.name,
      description: adventure.tagline ?? stripEmphasis(adventure.description),
      image: absoluteImage,
      url: `${SITE_URL}/experiences/${slug}`,
      category: adventure.type,
      // The operators sell the trip, not us: the page offers their price range, not an offer of its own
      ...(operatorPrices.length > 0 ? {
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "INR",
          lowPrice: Math.min(...operatorPrices),
          highPrice: Math.max(...operatorPrices),
          offerCount: operatorPrices.length,
        },
      } : {}),
      // No aggregateRating: the only ratings we have are operators' Google
      // ratings (not this trek's) and seed reviews (not real), and Google's
      // review-snippet rules allow neither. Add it back from real traveller
      // reviews once there are enough of them.
    },
    breadcrumbStructuredData(destination
      ? [{ label: "Destinations", href: "/destinations" }, { label: destination.name, href: `/destinations/${destination.slug}` }, { label: adventure.name, href: `/experiences/${slug}` }]
      : [{ label: "Explore", href: "/explore" }, { label: adventure.name, href: `/experiences/${slug}` }]),
    ...(faqs.length > 0 ? [faqStructuredData(faqs)] : []),
  ];

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <MobileBookBar
        adventureName={adventure.name}
        priceFrom={lead?.price}
        priceIsFull={lead?.full}
        difficulty={difficultyLabel(adventure)}
        duration={adventure.durationDays ?? adventure.duration}
        operatorWebsite={featuredOp?.website}
        slug={adventure.slug}
        operatorName={featuredOp?.name}
        operatorCount={allOperators.length}
        seasonUrgency={seasonUrgency}
        nextDeparture={nextDeparture}
      />
      <ScrollToTop />
      <Navbar />

      {/* ── HERO ──────────────────────────────────────────────── */}
      {/* A dusk-mountain tone behind the photo, so a slow connection sees colour rather than black */}
      <section className="relative h-[44vh] min-h-[320px] sm:h-[48vh] lg:h-[50vh] lg:min-h-[400px] max-h-[520px] flex items-end overflow-hidden" style={{ background: "linear-gradient(165deg, #6f7f8c 0%, #46535e 45%, #262d34 100%)" }}>
        <Image
          src={adventure.heroImage}
          alt={adventure.name}
          fill
          priority
          sizes={HERO_SIZES}
          {...photoBlur(adventure.heroImage)}
          className="object-cover"
          style={{ objectFit: "cover" }}
        />
        {/* A quiet fade at the bottom for the title; the photo stays untinted above it */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/45 to-transparent" />

        {/* Back button */}
        <ExploreBackLink slug={slug} />

        {/* Hero text */}
        <div className="relative z-10 max-w-7xl mx-auto px-5 lg:px-8 pb-6 md:pb-8 w-full">
          <div className="max-w-3xl">
            <p className="text-[12px] tracking-[0.12em] lowercase mb-2 text-white/80" style={{ fontVariant: "small-caps" }}>
              {adventure.type} · {adventure.state}
            </p>
            {/* The traveller rating sits as a superscript after the title, but outside the <h1>, so
                the heading screen readers and search engines read is the adventure's name alone */}
            <div className="text-[32px] sm:text-[44px] lg:text-[52px] tracking-[-0.025em] leading-[1.02] mb-2" style={{ color: "#f7f3ee" }}>
              <h1 className="inline text-[1em] !font-normal tracking-[inherit] leading-[inherit]" style={{ color: "inherit" }}>{routeLabel(adventure)}</h1>
              {travellerRating && (
                <a
                  href="#community"
                  aria-label={`Rated ${travellerRating.avg.toFixed(1)} out of 5 from ${travellerRating.count} traveller review${travellerRating.count !== 1 ? "s" : ""}`}
                  title={`${travellerRating.count} traveller review${travellerRating.count !== 1 ? "s" : ""}`}
                  className="relative -top-[1.05em] ml-1.5 sm:ml-2.5 inline-flex items-center gap-1 align-baseline whitespace-nowrap font-sans text-xs sm:text-sm md:text-base font-medium tracking-normal text-white/85 hover:text-white transition-colors"
                >
                  <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#ff8a4c] fill-[#ff8a4c]" aria-hidden />
                  {travellerRating.avg.toFixed(1)}
                  {/* The count says it's from travellers, and how many, without a hover */}
                  <span className="text-white/55 font-normal">({travellerRating.count})</span>
                </a>
              )}
            </div>
            <p className="text-white/85 text-[14px] md:text-[16px] leading-relaxed max-w-xl">
              {adventure.tagline}
            </p>
          </div>
        </div>

        {/* Top-right: Compare + Save with labels */}
        <HeroActions adventure={adventure} hasTrail={!!trail} />
      </section>

      <SectionNav hasFaq={faqs.length > 0} />

      {/* Everything below the hero sits on the same topographic texture as the home page */}
      <div className="topo">

        {/* ── STATS + WEATHER ZONE ──────────────────────────────── */}
        {/* No fade-in on the page's own content: after a jump or a quick scroll it left sections
            blank for a moment */}
        <div className="pt-3" style={READABLE_TONES}>

          {/* Stats strip — trek facts only, plus live weather. Price lives in the
              booking card / mobile bar and the operator section; type is in the
              hero; operator ratings live in the operator section. */}
          <StatsStrip
            weather={{
              lat: adventure.lat,
              lng: adventure.lng,
              locationName: adventure.baseCamp ?? adventure.startingPoint ?? adventure.state,
              altitude: adventure.altitude,
              isBaseCamp: !!(adventure.baseCamp || adventure.startingPoint),
            }}
            trail={trail}
            name={adventure.name}
            slug={adventure.slug}
            stats={[
                // Treks count trailhead to trailhead; operators' trips are longer as they add the travel days
                { label: adventure.type === "Trekking" ? "On the trail" : "Duration", value: adventure.durationRange ?? adventure.durationDays },
                ...(adventure.distance ? [{ label: "Distance", value: adventure.distanceRange ?? adventure.distance }] : []),
                ...((adventure.altitude || adventure.depth) ? [{ label: adventure.type === "Diving" ? "Max Depth" : "Max Altitude", value: adventure.depth ?? adventure.altitude }] : []),
                { label: "Best Season", value: adventure.bestSeason },
                ...((adventure.type === "Trekking" || adventure.type === "Mountaineering") && adventure.baseCamp ? [{ label: "Base Camp", value: adventure.baseCamp }] : []),
                ...(adventure.type === "Motorcycling" && adventure.startingPoint ? [{ label: "Starting Point", value: adventure.startingPoint }] : []),
                {
                  // With an operator grade to set it beside, the label says whose grade the big one is
                  label: operatorGrade ? "Our grade" : "Difficulty",
                  // Our ACE grade weighs altitude and cold, so it can sit above the operators' own
                  // grade: say so, rather than leave "Hard" beside their "Easy to moderate"
                  value: operatorGrade
                    // Whose grade is whose, in words: a bare "operators say easy" under "Moderate" reads as a contradiction
                    ? <span title={`Our ACE grade, which weighs altitude and cold. The operators' own grade is ${operatorGrade}.`}>{difficulty}<span className="block text-[11px] font-normal leading-tight mt-0.5" style={{ color: "var(--text-tertiary)" }}>operators: {operatorGrade.toLowerCase()}</span></span>
                    : isEstimated(adventure)
                      ? <span title={ESTIMATE_NOTE}>{difficulty}<span className="block text-[11px] font-normal leading-tight mt-0.5" style={{ color: "var(--text-tertiary)" }}>early estimate</span></span>
                      : difficulty,
                },
            ]}
          />

        </div>

        {/* ── MAIN CONTENT ──────────────────────────────────────── */}
        <div className="max-w-7xl mx-auto px-5 lg:px-8 pt-5 sm:pt-6 pb-10" style={READABLE_TONES}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">

            {/* ── LEFT COLUMN — chapters on a trail line ── */}
            <div className="lg:col-span-2 relative pl-8 sm:pl-10">
              {/* The trail: one thin orange line running through every section's dot */}
              <span
                aria-hidden
                className="absolute left-[7px] sm:left-[11px] top-2 bottom-10 w-px"
                style={{ background: "linear-gradient(to bottom, #ff5100 0%, rgba(255,81,0,0.45) 60%, rgba(255,81,0,0) 100%)" }}
              />

              {/* Overview — one paragraph; what makes the adventure special is
                  highlighted in place rather than repeated in a section of its own */}
              <AccordionSection id="overview" label="the adventure" title="Overview" defaultOpen>
                <p className="text-[14px] leading-[1.6] max-w-[70ch]" style={{ color: "var(--text-secondary)" }}>
                  <Emphasis
                    text={adventure.description}
                    // Brighter text only: the orange underline band made every highlight read as a link
                    className="font-medium [color:var(--text-primary)]"
                  />
                </p>
              </AccordionSection>

              {/* Safety & Prep: collapsed to its hazards in one line, the notes, packing list
                  and guides a tap away */}
              <AccordionSection id="safety" label="safety and prep" title="What to know before you go" defaultOpen={safetyOpen} mobileDefaultOpen={false} peek={
                // The warnings themselves show even while folded, so nobody has to open the section to learn them
                <Peek>
                  {hazards.length > 0 && <>Prepare for <span style={{ color: "var(--text-primary)" }}>{hazards.join(", ").toLowerCase()}</span>. </>}
                  {adventureText.safetyNotes && <span style={{ color: "var(--text-primary)" }}>{adventureText.safetyNotes} </span>}
                  <span className="whitespace-nowrap">Packing list and guides inside</span>
                </Peek>
              }>
                <div className="space-y-3">
                  <div className="max-w-[66ch]">
                    <p className="text-[14px] leading-[1.6]" style={{ color: "var(--text-secondary)" }}>{adventureText.safetyNotes}</p>
                    {(showAltitudeWarning || showFatalFallWarning || showExtremeIsolationWarning || showTechnicalWarning || showPhysicalExhaustionWarning || showWaterWarning) && (
                      <HazardBadges
                        showAltitude={showAltitudeWarning}
                        showExhaustion={showPhysicalExhaustionWarning}
                        showFatalFall={showFatalFallWarning}
                        showIsolation={showExtremeIsolationWarning}
                        showTechnical={showTechnicalWarning}
                        showWater={showWaterWarning}
                      />
                    )}
                    <MedicalCautionNote slug={adventure.slug} />
                  </div>

                  <PackingList
                    adventureType={adventure.type}
                    difficulty={difficulty}
                    altitudeM={altM}
                    bestSeason={adventure.bestSeason}
                    adventureAce={ace}
                    slug={adventure.slug}
                  />

                  <GuidesForTrek slug={adventure.slug} name={adventure.name} type={adventure.type} altitudeM={altM} hasTrail={!!trail} />
                </div>
              </AccordionSection>

              {/* Is this for you? The ACE™ check first, in the spotlight (our own measure of fit),
                  then the quick for / skip lists */}
              <AccordionSection id="suitability" label="suitability" title="Is this for you?" defaultOpen headerExtra={<GradingPill />} peek={<RadarPeek ace={ace} name={adventure.name} estimated={isEstimated(adventure)} />}>
                <div className="space-y-5">
                  <ACEProfileSection ace={ace} slug={adventure.slug} name={adventure.name} estimated={isEstimated(adventure)} />
                  <FitLists
                    whoFor={adventure.whoFor}
                    whoNot={adventureText.whoNot}
                    easier={easierAlternatives.length > 0 ? { href: "#easier", label: `Too much? See easier ${adventure.type.toLowerCase()} nearby` } : undefined}
                  />
                </div>
              </AccordionSection>

              {/* Where to book: the operator comparison and their start dates, one section with a switch */}
              <AccordionSection id="book-this-adventure" label="book this adventure" title="Where to book" defaultOpen>
                <div id="operators-section">
                  <LiveBooking
                    operators={allOperators}
                    slug={adventure.slug}
                    trekName={adventure.name}
                    today={todayIso}
                    bookableFrom={bookableFrom}
                    liveOperator={allOperators.find((o) => o.name === LIVE_OPERATOR && o.offer)?.name}
                  />
                </div>
              </AccordionSection>

              {/* Community: collapsed to a one-line summary, the reviews a tap away */}
              <AccordionSection id="community" label="community" title="Traveller reviews" peek={
                <Peek>{travellerRating
                  ? <><span style={{ color: "var(--text-primary)" }}>★ {travellerRating.avg.toFixed(1)}</span> from {travellerRating.count} {travellerRating.count === 1 ? "review" : "reviews"}, and travellers&apos; photos</>
                  : "Reviews and photos from travellers. Been here? Share how it went"}</Peek>
              }>
                <CommunityCards slug={adventure.slug} adventureType={adventure.type} adventureName={adventure.name} operators={allOperators} />
              </AccordionSection>

              {/* People: who can tell you about it, and who wants to go */}
              <AccordionSection id="company" label="company" title="Go with someone" peek={
                <Peek>Ask someone who&apos;s done it, or find people to go with</Peek>
              }>
                <TrailCompany slug={adventure.slug} name={adventure.name} />
              </AccordionSection>

              {/* FAQ — the questions people search, answered from the facts above
                  (treks answer them in their Adventurepedia guide instead) */}
              {faqs.length > 0 && (
                <AccordionSection id="faq" label="quick answers" title="Frequently asked questions" peek={
                  <Peek>{faqs.length} quick answers, starting with “{faqs[0].question}”</Peek>
                }>
                  <dl className="space-y-3 max-w-[66ch]">
                    {faqs.map((f) => (
                      <div key={f.question}>
                        <dt><h3 className="text-[14px] font-medium leading-[1.5]" style={{ color: "var(--text-primary)" }}>{f.question}</h3></dt>
                        <dd className="text-[14px] leading-[1.6]" style={{ color: "var(--text-secondary)" }}>{f.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </AccordionSection>
              )}

              {/* For operators, not travellers: kept out of the booking area, at the end of the story */}
              <p className="pt-6">
                <Link href="/auth/operator-signup" className="inline-flex items-center gap-1 min-h-11 text-[12.5px] hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-tertiary)" }}>
                  Run this {adventure.type === "Trekking" ? "trek" : "trip"}? List your company <ArrowRight className="w-3 h-3" aria-hidden />
                </Link>
              </p>

              {/* Phones and tablets: the trail and nearby map, at the end of the story (the
                  sidebar, where it lives on desktop, is hidden at these sizes) */}
              {(nearbyAdventures.length > 0 || trail) && (
                <ScreenOnly below>
                  <div className="pt-6"><NearbyAdventuresMap current={adventure} nearby={nearbyAdventures} trail={trail} compact /></div>
                </ScreenOnly>
              )}
            </div>

            {/* ── RIGHT SIDEBAR — desktop-only: booking and the nearby map ── */}
            <StickySidebar className="hidden lg:block space-y-3 lg:sticky lg:self-start">

              {/* Book Now */}
              <BookingSidebarCard
                priceFrom={lead?.price}
                priceIsFull={lead?.full}
                priceNote={featuredOp ? priceNote(featuredOp) : undefined}
                priceChecked={featuredOp?.priceCheckedAt ? shortDate(featuredOp.priceCheckedAt, true) : undefined}
                operatorCount={allOperators.length}
                operatorWebsite={featuredOp?.website}
                slug={adventure.slug}
                operatorName={featuredOp?.name}
                hasVerifiedOperator={!!featuredOp?.verified}
                seasonUrgency={seasonUrgency}
                nextDeparture={nextDeparture}
                quote={QUOTE_REQUESTS ? { slug: adventure.slug, name: adventure.name, operators: adventure.operators.filter((o) => o.verified).map((o) => o.name) } : undefined}
              />

              {/* Nearby adventures map, with the trail and its GPX download when the trek has one
                  (desktop; phones get it after the Overview) */}
              {(nearbyAdventures.length > 0 || trail) && (
                <ScreenOnly below={false}>
                  <NearbyAdventuresMap current={adventure} nearby={nearbyAdventures} trail={trail} />
                </ScreenOnly>
              )}

            </StickySidebar>
          </div>
        </div>

        {/* ── SIMILAR ADVENTURES ────────────────────────────────── */}
        {similarTabs.length > 0 && (
          <div className="pt-0 pb-8 px-5 lg:px-8" style={READABLE_TONES}>
            <div className="max-w-7xl mx-auto">
              <SimilarTabs tabs={similarTabs} />
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}

/** A collapsed section's one-line summary; tapping it opens the section */
function Peek({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-1.5 flex items-center gap-1.5 text-[13.5px] leading-[1.5] max-w-[66ch] hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-secondary)" }}>
      <span>{children}</span>
      <ArrowRight className="w-3.5 h-3.5 shrink-0 rotate-90" style={{ color: "var(--text-tertiary)" }} />
    </span>
  );
}
