"use client";

import { usePathname, useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { setStoryLiked, useLikedStories } from "@/lib/storyLikes";

/** Keeps a story in your "Liked" list on the Stories page, and tells its author when you're logged in.
 *  Shows no number, so a quiet story doesn't look unloved. */
export default function StoryLikeButton({ slug }: { slug: string }) {
  const liked = useLikedStories().includes(slug);
  const router = useRouter();
  const pathname = usePathname();
  const label = liked ? "Liked" : "Like this story";

  function toggleLike(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!setStoryLiked(slug, !liked)) {
      toast.error("Your browser won't let us keep that like. Private browsing can do that.");
      return;
    }
    // The heart is already in place; saving it for the author can finish on its own
    fetch("/api/stories/like", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, on: !liked }) }).catch(() => {});
    if (liked) {
      toast("Removed from your liked stories");
    } else {
      toast.success("Added to your liked stories", pathname === "/stories"
        ? { description: "Find it under Liked, above the stories." }
        : { action: { label: "See them", onClick: () => router.push("/stories?activity=liked#all-stories") } });
    }
  }

  return (
    <button
      onClick={toggleLike}
      aria-pressed={liked}
      aria-label={label}
      title={label}
      className="flex items-center justify-center rounded-full w-9 h-9 transition-all active:scale-90"
      style={{ background: "var(--bg-surface-2)", border: "1px solid var(--border-subtle)" }}
    >
      <Heart className="w-4 h-4 transition-colors" style={{ color: liked ? "#ff4d6d" : "var(--text-tertiary)", fill: liked ? "#ff4d6d" : "transparent" }} />
    </button>
  );
}
