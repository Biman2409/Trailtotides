"use client";

import { SAY } from "@/lib/messages";
import { Heart, GitCompareArrows, CheckCheck, Share2, Check, WifiOff } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSaveAdventure } from "@/lib/useSaveAdventure";
import { useCompare } from "@/contexts/CompareContext";
import CheckInButton from "@/components/ui/custom/CheckInButton";
import { useState } from "react";
import { toast } from "sonner";
import type { Adventure } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import TakeOffline from "./TakeOffline";

// These buttons sit just under the fixed navbar, so their labels open below
// them; opening upward (the default) put them behind the navbar
const TIP_BELOW = { side: "bottom", sideOffset: 6 } as const;

export default function HeroActions({ adventure, hasTrail = false }: { adventure: Adventure; hasTrail?: boolean }) {
  const { saved, save } = useSaveAdventure(adventure.slug);
  const { add, remove, isSelected, isFull, selected, openDrawer } = useCompare();
  const inCompare = isSelected(adventure.id);
  const kind = adventure.type === "Trekking" ? "trek" : "adventure";
  const [shared, setShared] = useState(false);

  // Compare is open to everyone; only the wishlist needs an account
  function handleCompare() {
    if (inCompare) {
      remove(adventure.id);
      toast("Removed from compare");
    } else if (isFull) {
      toast.error("Three's the limit. Remove one from compare to add this.");
    } else {
      add(adventure);
      // From the second one on there is something to compare
      toast.success("Added to compare", selected.length > 0
        ? { action: { label: "Compare now", onClick: openDrawer } }
        : { description: "Add one or two more to see them side by side." });
    }
  }

  async function handleShare() {
    const url = `${SITE_URL}/experiences/${adventure.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: adventure.name, text: adventure.tagline, url });
      } catch {
        // user cancelled the native share sheet — no-op
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      toast.success(SAY.linkCopied);
      setTimeout(() => setShared(false), 2000);
    } catch {
      toast.error(SAY.linkNotCopied);
    }
  }

  // Every button says what it does, phones included: the compare and tick icons are hard to guess
  // on their own. The heart and share icons are ones everyone knows, so phones keep those bare to
  // fit the row beside the back button
  const labelled = "flex items-center justify-center gap-1 sm:gap-1.5 h-9 min-w-9 px-2 sm:px-3 rounded-xl text-[12px] sm:text-[13px] font-medium whitespace-nowrap transition-all duration-200 backdrop-blur-md";
  const label = (text: string) => <span>{text}</span>;
  const wideLabel = (text: string) => <span className="hidden sm:inline">{text}</span>;

  return (
    <div className="absolute top-20 right-5 lg:right-8 z-20 flex items-center gap-1.5 sm:gap-2">

      {/* ── Wishlist (first) — the most-used action ── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={save}
            aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
            className={labelled}
            style={saved
              ? { background: "rgba(255,81,0,0.18)", color: "#ff7d47", border: "1px solid rgba(255,81,0,0.4)", boxShadow: "0 0 12px rgba(255,81,0,0.2)" }
              : { background: "rgba(0,0,0,0.45)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.15)" }
            }
          >
            {/* Always a heart, so it reads as the wishlist; logged-out visitors
                get the log-in prompt when they tap it */}
            <Heart className={`w-4 h-4 ${saved ? "fill-[#ff7d47]" : ""}`} aria-hidden />
            {wideLabel(saved ? "Saved" : "Save")}
          </button>
        </TooltipTrigger>
        <TooltipContent {...TIP_BELOW}>{saved ? "In your wishlist" : "Add to wishlist"}</TooltipContent>
      </Tooltip>

      {/* ── Compare (second) — evaluate against other adventures ── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={handleCompare}
            disabled={!inCompare && isFull}
            aria-label={inCompare ? `Remove from ${kind} comparison` : `Compare with other ${kind}s`}
            className={`${labelled} disabled:opacity-40 disabled:cursor-not-allowed`}
            style={inCompare
              ? { background: "rgba(255,81,0,0.18)", color: "#ff7d47", border: "1px solid rgba(255,81,0,0.4)", boxShadow: "0 0 12px rgba(255,81,0,0.2)" }
              : { background: "rgba(0,0,0,0.45)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.15)" }
            }
          >
            {inCompare ? <CheckCheck className="w-4 h-4" aria-hidden /> : <GitCompareArrows className="w-4 h-4" aria-hidden />}
            {/* "treks" (or "adventures") so it isn't mistaken for the operator comparison under Where to book */}
            {label(inCompare ? "Comparing" : "Compare")}{!inCompare && wideLabel(` ${kind}s`)}
          </button>
        </TooltipTrigger>
        <TooltipContent {...TIP_BELOW}>{inCompare ? `Added to your ${kind} comparison` : isFull ? `Your ${kind} comparison is full` : `Compare with other ${kind}s`}</TooltipContent>
      </Tooltip>

      {/* ── Mark as done (third) — beside Wishlist and Compare, the personal actions ── */}
      <CheckInButton slug={adventure.slug} className={labelled} />

      {/* ── Take offline: wider screens only; phones have it in the band just below the photo ── */}
      {hasTrail && (
        <TakeOffline slug={adventure.slug} name={adventure.name} from="hero" className={`hidden md:flex ${labelled.replace("flex ", "")}`}
          style={{ background: "rgba(0,0,0,0.45)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.15)" }}>
          <WifiOff className="w-4 h-4" aria-hidden /> Take offline
        </TakeOffline>
      )}

      {/* ── Share (last) — the outward action, at the edge ── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={handleShare}
            aria-label="Share this adventure"
            className={labelled}
            style={{ background: "rgba(0,0,0,0.45)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.15)" }}
          >
            {shared ? <Check className="w-4 h-4" aria-hidden /> : <Share2 className="w-4 h-4" aria-hidden />}
            {wideLabel(shared ? "Copied" : "Share")}
          </button>
        </TooltipTrigger>
        <TooltipContent {...TIP_BELOW}>{shared ? "Copied" : "Share"}</TooltipContent>
      </Tooltip>

    </div>
  );
}
