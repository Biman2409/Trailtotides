"use client";

import { usePathname, useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { setStoryLiked, setStoryLikes, useLikedStories, useStoryLikes } from "@/lib/storyLikes";
import { visitorId } from "@/lib/visitor";
import { SAY } from "@/lib/messages";

/** Likes a story, with or without an account, and keeps it in your "Liked" list on the Stories page.
 *  The number shows from the first like, so a quiet story doesn't look unloved. */
export default function StoryLikeButton({ slug }: { slug: string }) {
  const liked = useLikedStories().includes(slug);
  const router = useRouter();
  const pathname = usePathname();
  const likes = useStoryLikes(slug);
  const label = (liked ? "Liked" : "Like this story") + (likes ? `, ${likes} so far` : "");

  function toggleLike(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!setStoryLiked(slug, !liked)) {
      toast.error("Your browser won't let us keep that like. Private browsing can do that.");
      return;
    }
    // The heart moves at once; the real number follows, or it goes back if the like didn't save
    const undo = (why: string) => { setStoryLiked(slug, liked); if (likes !== undefined) setStoryLikes(slug, likes); toast.error(why); };
    if (likes !== undefined) setStoryLikes(slug, likes + (liked ? -1 : 1));
    fetch("/api/stories/like", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, on: !liked, visitor: visitorId() }) })
      .then(async (r) => { const d = await r.json().catch(() => null); if (r.ok) setStoryLikes(slug, d.likes); else undo(d?.error ?? SAY.oops); }, () => undo(SAY.offline));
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
      className={`flex items-center justify-center gap-1.5 rounded-full h-9 transition-all active:scale-90 ${likes ? "px-3" : "w-9"}`}
      style={{ background: "var(--bg-surface-2)", border: "1px solid var(--border-subtle)" }}
    >
      <Heart className="w-4 h-4 transition-colors" style={{ color: liked ? "#ff4d6d" : "var(--text-tertiary)", fill: liked ? "#ff4d6d" : "transparent" }} />
      {!!likes && <span className="text-[13px] font-semibold tabular-nums" style={{ color: "var(--text-secondary)" }}>{likes}</span>}
    </button>
  );
}
