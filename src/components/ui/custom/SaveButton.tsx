"use client";

import { Heart } from "lucide-react";
import { useSaveAdventure } from "@/lib/useSaveAdventure";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

/** The heart on an adventure card. Signed out, tapping it asks the visitor to log in. */
export default function SaveButton({ slug, className = "" }: { slug: string; className?: string }) {
  const { saved, save } = useSaveAdventure(slug);
  const label = saved ? "Remove from wishlist" : "Save this adventure";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); save(); }}
          aria-label={label}
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 backdrop-blur-sm ${className}`}
          style={saved
            ? { background: "rgba(255,81,0,0.9)", color: "#fff", boxShadow: "0 0 0 1px rgba(255,81,0,0.5), 0 0 10px rgba(255,81,0,0.3)" }
            : { background: "rgba(0,0,0,0.5)", color: "rgba(255,255,255,0.7)", boxShadow: "0 0 0 1px rgba(255,255,255,0.1)" }
          }
        >
          <Heart className={`w-3.5 h-3.5 transition-all duration-200 ${saved ? "fill-white" : ""}`} />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
