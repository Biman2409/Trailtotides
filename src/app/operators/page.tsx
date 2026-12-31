import { byName } from "@/lib/exploreHelpers";
import { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import { getAllOperatorProfiles, getAllOperatorSubmissions } from "@/app/auth/operator-actions";
import { createClient } from "@/lib/supabase/server";
import { adventures, allListedOperators } from "@/lib/data";
import { ShieldCheck } from "lucide-react";
import SectionTexture from "@/components/ui/custom/SectionTexture";
import OperatorsClient, { OperatorCardData } from "./OperatorsClient";
import { operatorSlug } from "@/lib/operatorPages";
import { operatorPriceText } from "@/lib/leadPrices";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Trekking Operators in India & Nepal, Compared",
  description: "The trekking operators listed on Trail to Tides, with the adventures each runs, their prices, Google ratings and which listings we've checked.",
  openGraph: {
    title: "Adventure Operators — Trail to Tides",
    description: "Trekking operators across India and Nepal, with the adventures each runs and which listings we've checked.",
    url: `${SITE_URL}/operators`,
    images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "Adventure Operators — Trail to Tides" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Adventure Operators — Trail to Tides",
    description: "Trekking operators across India and Nepal.",
  },
  alternates: { canonical: `${SITE_URL}/operators` },
};

export const dynamic = "force-dynamic";

export default async function OperatorsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const isOperator = user?.user_metadata?.role === "operator";

  const [profiles, submissions] = await Promise.all([
    getAllOperatorProfiles(),
    getAllOperatorSubmissions(),
  ]);

  const approvedSubs = submissions.filter((s) => s.status === "approved");

  // Dynamic operators from Supabase (unverified until manually verified)
  // Only operators an admin has approved; a fresh sign-up stays off the public directory
  const dynamicCards: OperatorCardData[] = profiles.filter((p) => p.status === "approved").map((p) => {
    const opSubs = approvedSubs.filter((s) => s.operator_id === p.user_id);
    const prices: Record<string, string> = {};
    opSubs.forEach((s) => {
      const n = parseInt(s.price_from.replace(/[^\d]/g, ""), 10);
      prices[s.adventure_slug] = isNaN(n) ? s.price_from : `₹${n.toLocaleString("en-IN")}`;
    });
    const slugs = [...new Set(opSubs.map((s) => s.adventure_slug))];
    return {
      id: p.user_id,
      company_name: p.company_name,
      website: p.website,
      email: p.email,
      logo_url: p.logo_url ?? null,
      adventureSlugs: slugs,
      prices,
      verified: false,
      rating: null,
      adventureDetails: adventures
        .filter((a) => slugs.includes(a.slug))
        .map((a) => ({ slug: a.slug, name: a.name, type: a.type, state: a.state, heroImage: a.heroImage })),
    };
  });

  // Every operator listed on an adventure in data.ts, verified or not, so this page shows the
  // same operators (and the same count) as the adventure pages and the homepage
  const staticVerifiedNames = new Set<string>();
  const staticCards: OperatorCardData[] = [];
  const isVerified = new Map(allListedOperators.map((o) => [o.name, o.verified]));
  adventures.forEach((adv) => {
    adv.operators.forEach((op) => {
      if (!staticVerifiedNames.has(op.name)) {
        staticVerifiedNames.add(op.name);
        const prices: Record<string, string> = {};
        const matchedAdventures = adventures.filter((a) => a.operators.some((o) => o.name === op.name));
        matchedAdventures.forEach((a) => {
          const match = a.operators.find((o) => o.name === op.name);
          if (match) prices[a.slug] = operatorPriceText(a.slug, match);
        });
        staticCards.push({
          id: `static-${op.name}`,
          company_name: op.name,
          website: op.website ?? null,
          email: "",
          adventureSlugs: matchedAdventures.map((a) => a.slug),
          prices,
          verified: isVerified.get(op.name) ?? false,
          rating: null,
          pageSlug: operatorSlug(op.name),
          adventureDetails: matchedAdventures.map((a) => ({
            slug: a.slug,
            name: a.name,
            type: a.type,
            state: a.state,
            heroImage: a.heroImage,
          })),
        });
      }
    });
  });

  // Google rating per operator: data.ts already holds one value per operator
  const ratings = new Map(allListedOperators.filter((o) => o.googleRating).map((o) => [o.name, o.googleRating]));
  staticCards.forEach((c) => { c.rating = ratings.get(c.company_name) ?? null; });

  // An operator who signed up and is also listed in data.ts shows once
  const staticKeys = new Set(staticCards.map((c) => c.company_name.trim().toLowerCase()));
  const allCards = [...staticCards, ...dynamicCards.filter((c) => !staticKeys.has(c.company_name.trim().toLowerCase()))]
    // Each operator's adventures A–Z, so a long "Show all" list can be scanned
    .map((c) => ({ ...c, adventureDetails: [...c.adventureDetails].sort(byName) }));

  // Headline numbers, all counted from the listings themselves
  const verifiedCards = staticCards.filter((c) => c.verified);
  const stats = {
    verified: verifiedCards.length,
    adventures: new Set(verifiedCards.flatMap((c) => c.adventureSlugs)).size,
    states: new Set(verifiedCards.flatMap((c) => c.adventureDetails.flatMap((a) => a.state.split(/\s*[/,]\s*/).map((s) => s.trim()).filter((s) => s && s !== "Nepal")))).size,
    rating: verifiedCards.length ? Math.round((verifiedCards.reduce((s, c) => s + (c.rating ?? 0), 0) / verifiedCards.length) * 10) / 10 : 0,
  };

  // Derive unique types & states from the listed adventures
  const allTypes = [...new Set(
    allCards.flatMap((c) => c.adventureDetails.map((a) => a.type))
  )].sort();

  const allStates = [...new Set(
    allCards.flatMap((c) => c.adventureDetails.flatMap((a) =>
      // split "Himachal Pradesh / Ladakh" into individual states
      a.state.split(/\s*[/,]\s*/).map((s) => s.trim()).filter(Boolean)
    ))
  )].sort();

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <ScrollToTop />
      <Navbar />

      {/* ── Header ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-28 lg:pt-36 pb-10 px-5 lg:px-8">
        <SectionTexture kind="trail" color="#ff5100" at="85% 20%" />
        <div className="relative max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="min-w-0 max-w-2xl">
            <p className="font-mono text-[11px] font-bold tracking-[0.24em] uppercase mb-4" style={{ color: "var(--accent-ink)" }}>
              Operators
            </p>
            <h1 className="text-[2.6rem] sm:text-5xl lg:text-6xl leading-[1.02]" style={{ color: "var(--text-primary)", textWrap: "balance" }}>
              The people who <span style={{ color: "var(--accent-ink)" }}>take you there</span>
            </h1>
            <p className="text-base sm:text-[17px] mt-5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Companies running treks across India and Nepal. The ones marked{" "}
              <span className="inline-flex items-center gap-1 font-semibold" style={{ color: "var(--accent-green)" }}><ShieldCheck className="w-4 h-4" />Listing checked</span>{" "}
              have had their listing here reviewed by our team. That isn&apos;t a safety certification.
            </p>
          </div>
          {/* Operator actions live in the "For operators" block below; this page leads with the operators */}
        </div>
      </section>

      {/* ── Filtered operator grid (client component) ──────────── */}
      <OperatorsClient cards={allCards} allTypes={allTypes} allStates={allStates} stats={stats} isOperator={isOperator} />

      <Footer />
    </div>
  );
}
