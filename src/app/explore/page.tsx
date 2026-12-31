import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreClient, { ExploreDefault } from "./ExploreClient";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Compare Treks & Adventures in India & Nepal",
  description:
    "Compare treks, motorcycle and cycling trips, climbs and rafting across India and Nepal by difficulty, days, season and price, matched to your fitness.",
  openGraph: {
    title: "Explore Adventures — Trail to Tides",
    description:
      "Browse and filter handpicked adventures across India — trekking, biking, climbing, kayaking, and more.",
    url: `${SITE_URL}/explore`,
    images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "Explore Adventures — Trail to Tides" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Explore Adventures — Trail to Tides",
    description: "Browse and filter handpicked adventures across India — trekking, biking, climbing, kayaking, and more.",
    images: [`${SITE_URL}/opengraph-image`],
  },
  alternates: { canonical: `${SITE_URL}/explore` },
};

// One saved page for everyone, because building it per visit was the site's busiest server work.
// The filters are in the address, which only the browser knows here, so the saved HTML holds the
// unfiltered page (real cards and links, for crawlers and a fast first view) and the browser swaps in
// the filtered one. Filtered addresses are kept out of the index by next.config.ts.
export const revalidate = 86400;

// On a filtered link, show the unfiltered cards as blank loading cards until the right ones are in
const HIDE_IF_FILTERED = `if(/[?&](q|type|state|subRegion|difficulty|dur|month|max|ace|editor|region|sort|view|show|saved)=/.test(location.search))document.currentScript.parentElement.dataset.filtered=""`;

export default function ExplorePage() {
  return (
    <Suspense fallback={
      <div className="group/saved">
        <script dangerouslySetInnerHTML={{ __html: HIDE_IF_FILTERED }} />
        <div className="group-data-[filtered]/saved:[&_header_p:last-child]:invisible group-data-[filtered]/saved:[&_[id^=card-]]:animate-pulse group-data-[filtered]/saved:[&_[id^=card-]]:rounded-2xl group-data-[filtered]/saved:[&_[id^=card-]]:bg-[var(--bg-surface-2)] group-data-[filtered]/saved:[&_[id^=card-]>*]:invisible">
          <ExploreDefault />
        </div>
      </div>
    }>
      <ExploreClient />
    </Suspense>
  );
}
