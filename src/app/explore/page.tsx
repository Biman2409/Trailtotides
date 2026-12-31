import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreClient, { ExploreDefault } from "./ExploreClient";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Explore Adventures",
  description:
    "Browse and filter handpicked adventures across India — trekking, biking, climbing, kayaking, and more. Filter by region, difficulty, duration, and season.",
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

// On a filtered link, hide the unfiltered cards until the right ones are in
const HIDE_IF_FILTERED = `if(/[?&](q|type|state|subRegion|difficulty|dur|month|max|ace|editor|region|sort|view|show|saved)=/.test(location.search))document.currentScript.parentElement.dataset.filtered=""`;

export default function ExplorePage() {
  return (
    <Suspense fallback={
      <div className="data-[filtered]:[&_main]:invisible data-[filtered]:[&_header]:invisible">
        <script dangerouslySetInnerHTML={{ __html: HIDE_IF_FILTERED }} />
        <ExploreDefault />
      </div>
    }>
      <ExploreClient />
    </Suspense>
  );
}
