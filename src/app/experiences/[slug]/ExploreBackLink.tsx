"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { returnToExplore } from "@/lib/explorePlace";

/** Back to where they were on Explore; for someone who came from elsewhere, to this adventure's card. */
export default function ExploreBackLink({ slug }: { slug: string }) {
  const router = useRouter();
  return (
    <Link
      href={`/explore?scroll=${slug}`}
      scroll={false}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const href = returnToExplore();
        if (!href) return;
        e.preventDefault();
        router.push(href, { scroll: false });
      }}
      aria-label="All Adventures"
      className="absolute top-20 left-5 lg:left-8 z-20 flex items-center gap-2 text-white/60 hover:text-white transition-all text-sm font-medium backdrop-blur-md px-3 sm:px-4 py-2 rounded-full"
      style={{ background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.12)" }}
    >
      <ChevronLeft className="w-4 h-4" aria-hidden />
      <span className="hidden sm:inline">All Adventures</span>
    </Link>
  );
}
