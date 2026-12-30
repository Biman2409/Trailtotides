"use client";

import { SAY } from "@/lib/messages";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, MessageCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { announceEarned } from "@/lib/awardXP";
import PersonName from "@/components/people/PersonName";
import ReportButton from "@/components/people/ReportButton";
import { loginHref } from "@/lib/loginHref";
import { setVisitorLiked, useVisitorLikes, visitorId } from "@/lib/visitor";
import { MAX_COMMENT, timeAgo, type CommunityComment, type CommunityCounts, type CommunityKind } from "@/lib/community";

/** The API's answer, or its own words for what went wrong */
async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) })
    .catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error ?? (res ? SAY.oops : SAY.offline));
  return data as T;
}
const words = (e: unknown) => (e instanceof Error ? e.message : SAY.oops);

const PILL = "inline-flex items-center gap-1.5 min-h-11 sm:min-h-9 px-3 rounded-full text-[13px] font-medium transition-colors disabled:cursor-default";

/**
 * Like and comment on one traveller photo or review, or comment on a mate's trip. Anyone can read, and like a photo;
 * members can like other people's reviews too and comment on any, so the person who posted can answer.
 */
export default function CommunityBar({ kind, id, mine, signedIn, counts, onCounts, next, lead }: {
  kind: CommunityKind;
  id: string;
  /** You posted it: you see its likes but can't add one */
  mine: boolean;
  signedIn: boolean;
  counts: CommunityCounts;
  onCounts: (c: CommunityCounts) => void;
  /** Where logging in brings you back to */
  next: string;
  /** Shown in place of the like button, where cheering works another way */
  lead?: React.ReactNode;
}) {
  const router = useRouter();
  const panelId = useId();
  const { likes, comments: total } = counts;
  // Without an account, the browser remembers which photos you liked
  const visitorLiked = useVisitorLikes().includes(id);
  const liked = signedIn ? counts.liked : visitorLiked;
  const [liking, setLiking] = useState(false);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<CommunityComment[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const set = (c: Partial<CommunityCounts>) => onCounts({ likes, liked, comments: total, ...c });

  async function toggleLike() {
    const visitor = signedIn && !visitorLiked ? undefined : visitorId();
    if (!signedIn && (kind !== "photo" || !visitor)) {
      toast.error(`Log in to like this ${kind}.`, { action: { label: "Log in", onClick: () => router.push(loginHref(next)) } });
      return;
    }
    if (liking) return;
    setLiking(true);
    set({ liked: !liked, likes: Math.max(0, likes + (liked ? -1 : 1)) });
    try {
      set(await send<{ likes: number; liked: boolean }>("/api/community/likes", "POST", { kind, id, on: !liked, visitor }));
      if (!signedIn) setVisitorLiked(id, !liked);
      else if (visitorLiked) setVisitorLiked(id, false);
    } catch (e) {
      set({ liked, likes });
      toast.error(words(e));
    } finally {
      setLiking(false);
    }
  }

  async function load() {
    setLoadFailed(false);
    try {
      setList((await send<{ comments: CommunityComment[] }>(`/api/community/comments?kind=${kind}&id=${id}`, "GET")).comments);
    } catch {
      setLoadFailed(true);
    }
  }

  function toggleOpen() {
    setOpen(!open);
    if (!open && !list) load();
  }

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || posting) return;
    setPosting(true);
    setError("");
    try {
      const { comment } = await send<{ comment: CommunityComment }>("/api/community/comments", "POST", { kind, id, body: draft });
      setList((l) => [...(l ?? []), comment]);
      set({ comments: total + 1 });
      setDraft("");
      announceEarned("comment");
    } catch (err) {
      setError(words(err));
    } finally {
      setPosting(false);
    }
  }

  async function remove(commentId: string) {
    if (!confirm("Delete this comment? This can't be undone.")) return;
    setRemoving(commentId);
    try {
      await send(`/api/community/comments?id=${commentId}`, "DELETE");
      setList((l) => l?.filter((c) => c.id !== commentId) ?? null);
      set({ comments: Math.max(0, total - 1) });
      toast("Comment deleted.");
    } catch (e) {
      toast.error(words(e));
    } finally {
      setRemoving(null);
    }
  }

  const pillStyle = { background: "rgba(var(--fg-rgb),0.06)", color: "var(--text-secondary)" };
  return (
    <div>
      <div className="flex items-center gap-2">
        {lead ?? <button type="button" onClick={toggleLike} disabled={mine} aria-pressed={mine ? undefined : liked}
          aria-label={mine ? `${likes} like${likes === 1 ? "" : "s"} on your ${kind}` : `Like this ${kind}, ${likes} so far`}
          className={PILL} style={pillStyle}>
          <Heart aria-hidden className="w-4 h-4" style={liked ? { color: "#ff4d6d", fill: "#ff4d6d" } : undefined} />
          {likes > 0 ? likes : mine ? "0" : "Like"}
        </button>}
        <button type="button" onClick={toggleOpen} aria-expanded={open} aria-controls={panelId}
          aria-label={`Comments, ${total} so far`} className={PILL} style={pillStyle}>
          <MessageCircle aria-hidden className="w-4 h-4" />
          {total > 0 ? total : "Comment"}
        </button>
      </div>

      <div id={panelId} hidden={!open} className="mt-3 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
        {loadFailed ? (
          <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
            Couldn&apos;t load the comments. <button type="button" onClick={load} className="underline font-medium">Try again</button>
          </p>
        ) : !list ? (
          <Loader2 aria-label="Loading comments" className="w-4 h-4 animate-spin" style={{ color: "var(--text-secondary)" }} />
        ) : list.length === 0 ? (
          <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>Quiet up here. Say something nice.</p>
        ) : (
          <ul className="space-y-3 max-h-64 overflow-y-auto">
            {list.map((c) => (
              <li key={c.id} className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px]" style={{ color: "var(--text-secondary)" }}>
                    <PersonName name={c.username} handle={c.handle} className="font-semibold" style={{ color: "var(--text-primary)" }} /> · {timeAgo(c.created_at)}
                  </p>
                  <p className="text-[13.5px] leading-[1.5] whitespace-pre-line break-words" style={{ color: "var(--text-primary)" }}>{c.body}</p>
                </div>
                {!c.mine && <ReportButton kind="comment" target={c.id} />}
                {c.mine && (
                  <button type="button" onClick={() => remove(c.id)} disabled={removing === c.id} aria-label="Delete your comment"
                    className="shrink-0 w-9 h-9 grid place-items-center rounded-full hover:text-red-400 transition-colors" style={{ color: "var(--text-secondary)" }}>
                    {removing === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {signedIn ? (
          <form onSubmit={post} className="mt-3">
            <div className="flex items-end gap-2">
              {/* 16px on phones: iPhones zoom the page in on anything smaller */}
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={MAX_COMMENT}
                aria-label="Your comment" placeholder={kind === "photo" ? "Say something about this photo" : kind === "review" ? "Reply to this review" : "How was it? Ask away"}
                className="flex-1 min-w-0 rounded-xl px-3 py-2 text-base sm:text-[13.5px] resize-none focus:outline-none focus:border-[#ff5100]"
                style={{ background: "rgba(var(--fg-rgb),0.05)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }} />
              <button type="submit" disabled={posting || !draft.trim()} aria-label="Post comment"
                className="shrink-0 w-11 h-11 grid place-items-center rounded-full bg-[#ff5100] text-[#1c1814] disabled:opacity-40">
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
            {error && <p role="alert" className="mt-1.5 text-[12.5px] text-red-500 dark:text-red-400">{error}</p>}
          </form>
        ) : (
          <a href={loginHref(next)} className="inline-block py-2 mt-1 text-[13px] font-semibold underline" style={{ color: "var(--text-primary)" }}>Log in to comment</a>
        )}
      </div>
    </div>
  );
}
