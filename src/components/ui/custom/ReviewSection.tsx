"use client";

import { SAY } from "@/lib/messages";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import { Star, Trash2, Loader2, ChevronDown, Plus } from "lucide-react";
import Image from "next/image";
import { announceEarned, xpChanged } from "@/lib/awardXP";
import { useTripLog } from "@/contexts/TripLogContext";
import { timeAgo, type CommunityCounts } from "@/lib/community";
import CommunityBar from "./CommunityBar";
import PersonName from "@/components/people/PersonName";
import ReportButton from "@/components/people/ReportButton";

/** Team notes have no counts: only travellers' reviews can be liked or commented on */
interface Review extends Partial<CommunityCounts> {
  handle?: string | null;
  id: string;
  username: string;
  rating: number;
  body: string;
  created_at: string;
  /** Posted from a member account (false: a note the team added to the listing) */
  member: boolean;
  /** Posted by whoever is looking */
  mine: boolean;
  avatar_id?: number | null;
}

interface Props {
  slug: string;
  currentUserId?: string;
  adventureType?: string;
  adventureName?: string;
  operators?: { name: string }[];
}

const SUMMIT_KEYWORDS = /summit|peak/i;

// Letter avatars get a tint picked from the name, so reviewers without a
// chosen avatar don't all share one colour
const INITIAL_TINTS = [
  "rgba(255,81,0,0.22)", "rgba(56,189,248,0.24)", "rgba(16,185,129,0.24)", "rgba(168,85,247,0.24)",
  "rgba(244,63,94,0.22)", "rgba(234,179,8,0.26)", "rgba(20,184,166,0.24)", "rgba(99,102,241,0.24)",
];

function initialTint(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return INITIAL_TINTS[h % INITIAL_TINTS.length];
}

function ctaText(type?: string, name?: string): string {
  if (type === "Trekking" && name && SUMMIT_KEYWORDS.test(name)) return "Done this summit? Tell others what to expect.";
  switch (type) {
    case "Trekking":       return "Done this trek? Tell others what to expect.";
    case "Mountaineering": return "Summited this peak? Share how it went.";
    case "Motorcycling":   return "Ridden this route? Share the experience.";
    case "Cycling":        return "Cycled this route? Share the experience.";
    case "Diving":         return "Dived here? Tell others what's down there.";
    case "Kayaking":       return "Paddled this stretch? Share your story.";
    case "River Rafting":  return "Rafted this stretch? Tell others how the rapids were.";
    case "Skiing":         return "Skied these slopes? Tell others about it.";
    case "Rock Climbing":  return "Climbed here? Share the beta.";
    case "Scrambling":     return "Scrambled this route? Share the conditions.";
    case "Paragliding":    return "Flown here? Tell others what it's like.";
    default:               return "Done this adventure? Share your experience.";
  }
}

function StarRating({ value, onChange, size = "md" }: { value: number; onChange?: (v: number) => void; size?: "sm" | "md" }) {
  const [hovered, setHovered] = useState(0);
  const sz = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  if (!onChange) {
    return (
      <div className="flex gap-0.5" role="img" aria-label={`Rated ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((s) => (
          <Star key={s} aria-hidden className={`${sz} ${s <= value ? "text-amber-400 fill-amber-400" : ""}`}
            style={s > value ? { color: "var(--text-muted)" } : undefined}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="flex" role="group" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onChange(s)}
          onMouseEnter={() => setHovered(s)}
          onMouseLeave={() => setHovered(0)}
          aria-label={`${s} star${s === 1 ? "" : "s"}`}
          aria-pressed={s === value}
          className="cursor-pointer p-1.5 -my-1.5 first:-ml-1.5"
        >
          <Star className={`${sz} transition-colors ${s <= (hovered || value) ? "text-amber-400 fill-amber-400" : ""}`}
            style={s > (hovered || value) ? { color: "var(--text-muted)" } : undefined}
          />
        </button>
      ))}
    </div>
  );
}

export default function ReviewSection({ slug, currentUserId, adventureType, adventureName, operators = [] }: Props) {
  const { markDone, isDone } = useTripLog();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  // Not the same as having none: saying "no reviews yet" when they didn't load would be untrue
  const [loadFailed, setLoadFailed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  // Adventure review fields
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");

  // Operator rating fields
  const [opDropdownOpen, setOpDropdownOpen] = useState(false);
  const [selectedOp, setSelectedOp] = useState<string | null>(null);
  const [customOp, setCustomOp] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [opRating, setOpRating] = useState(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  function updateScrollState() {
    const el = scrollRef.current;
    if (!el) return;
    setActiveIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  useEffect(() => { updateScrollState(); }, [reviews]);

  const hasReviewed = currentUserId ? reviews.some((r) => r.mine) : false;
  // Only reviews posted from a member account count toward the score. Notes the team added to the
  // listing (no account behind them) are shown, but never averaged or counted as traveller reviews.
  const travellerReviews = reviews.filter((r) => r.member);
  const avgRating = travellerReviews.length > 0 ? travellerReviews.reduce((sum, r) => sum + r.rating, 0) / travellerReviews.length : null;

  useEffect(() => {
    fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setReviews(d.reviews ?? []))
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const effectiveOpName = showCustomInput ? customOp.trim() : selectedOp;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) { setError("How many stars? Tap a rating first."); return; }
    if (!body.trim()) { setError("The stars are in. Now add a few words about how it went."); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, rating, body }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? SAY.oops); return; }
      setReviews((prev) => [data.review, ...prev]);

      // Submit operator rating if provided
      if (effectiveOpName && opRating > 0) {
        await fetch("/api/operator-ratings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, operatorName: effectiveOpName, rating: opRating }),
        });
      }

      setRating(0); setBody("");
      setSelectedOp(null); setCustomOp(""); setOpRating(0); setShowCustomInput(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      announceEarned("review");
      if (!isDone(slug)) markDone(slug);
    } catch {
      setError(SAY.offline);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/reviews?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setReviews((prev) => prev.filter((r) => r.id !== id));
        toast("Review deleted. You can write a new one any time.");
        // Review XP is once per adventure: give it back when their last review here goes
        if (!reviews.some((r) => r.id !== id && r.mine)) xpChanged();
      } else toast.error("We couldn't delete your review. Please try again.");
    } catch {
      toast.error(SAY.offline);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section>
      {/* Header */}
      {/* The section around it already says "Traveller reviews"; this is just the score */}
      <div className="flex items-center gap-2.5 px-5 py-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        {avgRating !== null ? (
          <>
            <span className="text-[20px] font-medium leading-none" style={{ color: "var(--text-primary)" }}>{avgRating.toFixed(1)}</span>
            <StarRating value={Math.round(avgRating)} />
            <span className="text-[13px]" style={{ color: "var(--text-secondary)" }}>{travellerReviews.length} traveller review{travellerReviews.length !== 1 ? "s" : ""}</span>
          </>
        ) : (
          // Say what the cards below are, so "none yet" doesn't sit over three reviews-looking notes
          <span className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
            {loading ? "Fetching reviews…" : loadFailed && !reviews.length ? "Reviews didn't load" : "No traveller reviews yet"}{reviews.length > 0 && !loading ? <>. Meanwhile, notes from our team</> : null}
          </span>
        )}
      </div>

      <div className="p-4">
        {/* Logged out: one quiet prompt that comes back to this page after login */}
        {!currentUserId && (
          <a
            href={`/auth/login?next=${encodeURIComponent(`/experiences/${slug}#community`)}`}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl mb-4 text-xs transition-all hover:brightness-110"
            style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", color: "var(--text-tertiary)" }}
          >
            <span>Done this {adventureType === "Trekking" ? "trek" : "adventure"}?</span>
            <span className="text-amber-400/70 font-semibold shrink-0">Log in to write a review →</span>
          </a>
        )}

        {/* Write form */}
        {currentUserId ? (
          !hasReviewed ? (
            !formOpen ? (
              <button
                onClick={() => setFormOpen(true)}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl mb-4 text-left transition-all hover:brightness-110 active:scale-[0.99]"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
              >
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(251,191,36,0.12)", border: "1px solid rgba(251,191,36,0.2)" }}>
                  <Star className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <span className="text-xs flex-1" style={{ color: "var(--text-tertiary)" }}>{ctaText(adventureType, adventureName)}</span>
                <span className="text-amber-400/60 text-xs font-semibold shrink-0">Write review →</span>
              </button>
            ) : (
            <form onSubmit={handleSubmit} className="rounded-xl p-3.5 mb-4 space-y-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
              <p className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>{ctaText(adventureType, adventureName)}</p>

              {/* Adventure rating */}
              <div className="flex items-center gap-3">
                <p className="text-[10px] uppercase tracking-widest shrink-0" style={{ color: "var(--text-tertiary)" }}>Rating</p>
                <StarRating value={rating} onChange={setRating} />
              </div>

              {/* Review body */}
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What was it like? Tips for others?"
                rows={3}
                maxLength={600}
                className="w-full rounded-lg p-2.5 text-xs resize-none focus:outline-none transition-colors"
                style={{ background: "var(--bg-surface-2)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
              />
              <div className="text-right">
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{body.length}/600</span>
              </div>

              {/* Operator section */}
              <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--border-subtle)" }}>
                <div className="px-3 py-2 flex items-center justify-between" style={{ background: "var(--bg-card)", borderBottom: "1px solid var(--border-subtle)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>Used an operator? Rate them</p>
                  <span className="text-[9px]" style={{ color: "var(--text-muted)" }}>Optional</span>
                </div>

                <div className="p-3 space-y-2.5">
                  {/* Operator picker */}
                  {!showCustomInput ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpDropdownOpen(v => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors"
                        style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", color: selectedOp ? "var(--text-secondary)" : "var(--text-muted)" }}
                      >
                        {selectedOp ?? "Select operator…"}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${opDropdownOpen ? "rotate-180" : ""}`} style={{ color: "var(--text-muted)" }} />
                      </button>
                      {opDropdownOpen && (
                        <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden shadow-xl" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
                          {operators.map((op) => (
                            <button
                              key={op.name}
                              type="button"
                              onClick={() => { setSelectedOp(op.name); setOpDropdownOpen(false); }}
                              className="w-full text-left px-3 py-2 text-xs transition-colors"
                              style={{ color: "var(--text-secondary)" }}
                              onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-card)"}
                              onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                            >
                              {op.name}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => { setShowCustomInput(true); setSelectedOp(null); setOpDropdownOpen(false); }}
                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-1.5 transition-colors"
                            style={{ color: "var(--accent-ink-soft)", borderTop: "1px solid var(--border-subtle)" }}
                          >
                            <Plus className="w-3 h-3" /> Other operator
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        value={customOp}
                        onChange={(e) => setCustomOp(e.target.value)}
                        placeholder="Operator name…"
                        className="flex-1 px-3 py-2 rounded-lg text-xs focus:outline-none"
                        style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                      />
                      <button type="button" onClick={() => { setShowCustomInput(false); setCustomOp(""); }}
                        className="text-xs transition-colors px-2"
                        style={{ color: "var(--text-muted)" }}>
                        Back
                      </button>
                    </div>
                  )}

                  {/* Operator star rating */}
                  {(selectedOp || (showCustomInput && customOp.trim())) && (
                    <div className="flex items-center gap-3 pt-0.5">
                      <p className="text-[10px] uppercase tracking-widest shrink-0" style={{ color: "var(--text-tertiary)" }}>Operator</p>
                      <StarRating value={opRating} onChange={setOpRating} size="sm" />
                      {opRating > 0 && <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{opRating}/5</span>}
                    </div>
                  )}
                </div>
              </div>

              {/* Submit row */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  {error && <p role="alert" className="text-red-400 text-xs">{error}</p>}
                  {success && <p className="text-emerald-400 text-xs font-medium">Posted. The next trekker says thanks.</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setFormOpen(false); setRating(0); setBody(""); setError(""); }}
                    className="text-xs transition-colors px-2 py-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 text-white font-semibold py-1.5 px-4 rounded-lg text-xs transition-colors disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, #ff5100, #ff7d47)" }}
                  >
                    {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
                    Post Review
                  </button>
                </div>
              </div>
            </form>
            )
          ) : (
            <div className="rounded-lg px-3 py-2.5 mb-4 flex items-center gap-2" style={{ background: "rgba(16,185,129,0.05)", border: "1px solid rgba(16,185,129,0.12)" }}>
              <Star className="w-3 h-3 fill-emerald-400 text-emerald-400" />
              <span className="text-emerald-400 text-xs">You&apos;ve had your say on this one. Thank you.</span>
            </div>
          )
        ) : null}

        {/* Reviews list */}
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--text-muted)" }} />
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-xs text-center py-6" style={{ color: "var(--text-tertiary)" }}>{loadFailed ? "We couldn't load the reviews. Refresh the page to try again." : "No reviews yet. Been here? Plant the first flag."}</p>
        ) : (
          <>
            <div
              ref={scrollRef}
              onScroll={updateScrollState}
              tabIndex={0}
              role="group"
              aria-label="Reviews, one at a time"
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
            >
              {reviews.map((r) => (
                <div key={r.id} className="flex-none w-full snap-start flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0" style={{ background: initialTint(r.username) }}>
                      {r.avatar_id
                        ? <Image src={`/avatars/avatar-${r.avatar_id}.png`} alt={r.username} fill sizes="28px" className="object-cover" />
                        : <span className="w-full h-full flex items-center justify-center text-xs font-bold" style={{ color: "var(--text-primary)" }}>{r.username.charAt(0).toUpperCase()}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[13px] leading-snug truncate" style={{ color: "var(--text-primary)" }}><PersonName name={r.username} handle={r.handle} /></p>
                      {/* Reviews that came with the listing (no account behind them) say so, rather than pass as a member's */}
                      <p className="text-[12px] mt-1" style={{ color: "var(--text-tertiary)" }} title={r.member ? undefined : "Added to this listing by the Trail to Tides team, not posted from a member account"}>
                        {r.member ? timeAgo(r.created_at) : "From the Trail to Tides team"}
                      </p>
                    </div>
                    {r.member && !r.mine && <ReportButton kind="review" target={r.id} />}
                    {r.mine && (
                      <button onClick={() => handleDelete(r.id)} disabled={deleting === r.id} className="transition-colors shrink-0" style={{ color: "var(--text-muted)" }}>
                        {deleting === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                  {/* Stars read as a traveller's rating, so team notes don't carry them */}
                  {r.member && <StarRating value={r.rating} />}
                  <p className="text-[14px] leading-[1.6]" style={{ color: "var(--text-secondary)" }}>{r.body}</p>
                  {r.member && (
                    <CommunityBar kind="review" id={r.id} mine={r.mine} signedIn={!!currentUserId}
                      counts={{ likes: r.likes ?? 0, liked: r.liked ?? false, comments: r.comments ?? 0 }}
                      onCounts={(c) => setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, ...c } : x)))}
                      next={`/experiences/${slug}#community`} />
                  )}
                </div>
              ))}
            </div>

            {reviews.length > 1 && (
              <div className="flex items-center justify-center mt-1">
                {/* The dot stays small; the button around it is big enough to tap */}
                {reviews.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Show review ${i + 1} of ${reviews.length}`}
                    aria-current={activeIndex === i ? "true" : undefined}
                    onClick={() => scrollRef.current?.scrollTo({ left: i * scrollRef.current.clientWidth, behavior: "smooth" })}
                    className="px-[3px] py-3 grid place-items-center"
                  >
                    <span
                      className={`block rounded-full transition-all ${activeIndex === i ? "w-4 h-1.5 bg-amber-400" : "w-1.5 h-1.5"}`}
                      style={activeIndex !== i ? { background: "var(--text-muted)" } : undefined}
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}