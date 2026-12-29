"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useWishlist } from "@/contexts/WishlistContext";
import { rememberForSignIn } from "@/lib/afterSignIn";
import { awardXP, revokeXP } from "@/lib/awardXP";
import { EMAIL_ALERTS } from "@/lib/features";
import { loginHref } from "@/lib/loginHref";

/** The heart, the same everywhere it appears: cards, the adventure page and the map */
export function useSaveAdventure(slug: string) {
  const { isSaved, toggle, signedIn, loading } = useWishlist();
  const router = useRouter();
  const saved = isSaved(slug);

  async function save() {
    // Still finding out who they are: a tap now shouldn't ask a member to log in
    if (loading && !signedIn) return;
    if (!signedIn) {
      toast.error("Log in to save this adventure.", {
        description: "We'll save it as soon as you're in.",
        action: { label: "Log in", onClick: () => { rememberForSignIn({ kind: "wishlist", slug }); router.push(loginHref()); } },
      });
      return;
    }
    if (!(await toggle(slug))) {
      toast.error(saved ? "It won't let go. Please try removing it again." : "That one slipped off your wishlist. Please try again.");
      return;
    }
    if (saved) {
      toast("Removed from your wishlist");
      revokeXP("wishlist", slug);
    } else {
      toast.success("Saved to your wishlist", EMAIL_ALERTS ? { description: "We'll email you when its season opens or the price drops." } : undefined);
      awardXP("wishlist", slug);
    }
  }

  return { saved, save };
}
