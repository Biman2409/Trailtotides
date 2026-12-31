"use client";

import { SAY } from "@/lib/messages";
import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Heart, Loader2, MessageCircle, Trash2, X, ZoomIn, Upload } from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import { announceEarned, xpChanged } from "@/lib/awardXP";
import { MAX_PICKED, PHOTO_TYPES, smallerPhoto } from "@/lib/smallerPhoto";
import { useTripLog } from "@/contexts/TripLogContext";
import { MAX_PHOTOS_PER_ADVENTURE, timeAgo, type CommunityCounts } from "@/lib/community";
import CommunityBar from "@/components/ui/custom/CommunityBar";
import PersonName from "@/components/people/PersonName";
import ReportButton from "@/components/people/ReportButton";

interface Photo extends CommunityCounts {
  handle?: string | null;
  id: string;
  slug: string;
  /** You added it, so you can remove it */
  mine: boolean;
  username: string;
  avatar_id?: number | null;
  caption: string;
  url: string;
  created_at: string;
}

interface Props {
  slug: string;
  currentUserId?: string;
  /** Reports the photo count once loaded (and after uploads/deletes) so the
   *  page can hide an empty Photos card */
  onCount?: (count: number) => void;
}

const VIEWER_BUTTON = "absolute z-10 w-11 h-11 rounded-full flex items-center justify-center bg-black/60 border border-white/25 text-white/90 hover:text-white transition-colors";

export default function PhotoGallery({ slug, currentUserId, onCount }: Props) {
  const { markDone, isDone } = useTripLog();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  // The photo open full screen, by its place in the list
  const [openAt, setOpenAt] = useState<number | null>(null);
  const lightbox = openAt === null ? null : photos[openAt] ?? null;
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/photos?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d) => setPhotos(d.photos ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slug]);

  // How many of the photos here are yours: each person can add up to MAX_PHOTOS_PER_ADVENTURE
  const mineCount = photos.filter((p) => p.mine).length;
  const full = mineCount >= MAX_PHOTOS_PER_ADVENTURE;
  const setCounts = (id: string, counts: CommunityCounts) => setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...counts } : p)));

  useEffect(() => {
    if (!loading) onCount?.(photos.length);
  }, [loading, photos.length, onCount]);

  // While a photo is open: Escape closes it, the arrows move through the set, the page stays put
  const viewing = lightbox !== null;
  const count = photos.length;
  useEffect(() => {
    if (!viewing) return;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      // Arrow keys typed into a comment move the cursor, not the photos
      if (e.key !== "Escape" && e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") setOpenAt(null);
      if (e.key === "ArrowRight") setOpenAt((i) => (i === null ? i : (i + 1) % count));
      if (e.key === "ArrowLeft") setOpenAt((i) => (i === null ? i : (i - 1 + count) % count));
    };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", onKey); opener?.focus(); };
  }, [viewing, count]);

  function handleFileChange(f: File | null) {
    if (!f) return;
    if (!PHOTO_TYPES.includes(f.type)) { setError(SAY.photoType); return; }
    if (f.size > MAX_PICKED) { setError(SAY.photoTooBig(40)); return; }
    setFile(f);
    setError("");
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFileChange(f);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const photo = await smallerPhoto(file);
      if (!photo) { setError(SAY.photoFake); return; }
      const form = new FormData();
      form.append("file", photo);
      form.append("slug", slug);
      form.append("caption", caption);
      const res = await fetch("/api/photos", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? SAY.photoFailed); return; }
      setPhotos((prev) => [data.photo, ...prev]);
      setFile(null);
      setPreview(null);
      setCaption("");
      if (mineCount + 1 >= MAX_PHOTOS_PER_ADVENTURE) setUploadOpen(false);
      toast.success("Nice shot. It's up.", { description: "Other trekkers can now like it and leave a comment.", duration: 3000 });
      announceEarned("photo");
      if (!isDone(slug)) markDone(slug);
    } catch {
      setError(SAY.offline);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/photos?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      setOpenAt(null);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      toast("Photo removed");
      // XP counts up to 3 photos per adventure — give one back only once fewer than that remain
      const mineLeft = photos.filter((p) => p.mine && p.id !== id).length;
      if (mineLeft < 3) xpChanged();
    } catch {
      toast.error("That photo is clinging on. Please try removing it again.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section>

      {/* Upload area — logged in only */}
      {currentUserId && !loading ? (
        full ? (
          <p className="px-3.5 py-3 rounded-xl text-xs leading-relaxed" style={{ background: "rgba(var(--fg-rgb),0.03)", border: "1px solid rgba(var(--fg-rgb),0.08)", color: "var(--text-secondary)" }}>
            You&apos;ve added your {MAX_PHOTOS_PER_ADVENTURE} photos here. Remove one to add another.
          </p>
        ) : !uploadOpen ? (
          <button
            onClick={() => setUploadOpen(true)}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl mb-4 text-left transition-all hover:brightness-110 active:scale-[0.99]"
            style={{ background: "rgba(var(--fg-rgb),0.03)", border: "1px solid rgba(var(--fg-rgb),0.08)" }}
          >
            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(255,81,0,0.1)", border: "1px solid rgba(255,81,0,0.2)" }}>
              <Camera className="w-3.5 h-3.5 text-[#ff5100]" />
            </div>
            <span className="text-xs flex-1" style={{ color: "var(--text-secondary)" }}>
              {mineCount ? `You've added ${mineCount} of ${MAX_PHOTOS_PER_ADVENTURE} photos.` : `Been here? Share up to ${MAX_PHOTOS_PER_ADVENTURE} photos from your trip.`}
            </span>
            <span className="text-[#ff5100]/60 text-xs font-semibold shrink-0">Add photo →</span>
          </button>
        ) : (
        <div className="mb-4">
          {!preview ? (
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(var(--fg-rgb),0.08)", background: "rgba(var(--fg-rgb),0.02)" }}>
              <div
                ref={dropRef}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 py-5 cursor-pointer transition-all duration-200 hover:bg-[#ff5100]/3"
              >
                <Camera className="w-5 h-5 text-black/25 dark:text-white/20" />
                <p className="text-black/45 dark:text-white/40 text-xs font-medium">Drop a photo or tap to upload</p>
                <p className="text-black/25 dark:text-white/20 text-[11.5px]">JPG, PNG, WebP · Max 8MB</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="flex items-center justify-between gap-3 px-3 pb-3 -mt-1">
                <p role="alert" className="text-red-400 text-xs">{error}</p>
                <button
                  onClick={() => { setUploadOpen(false); setFile(null); setPreview(null); setCaption(""); setError(""); }}
                  className="text-black/30 dark:text-white/25 text-xs hover:text-black/55 dark:hover:text-white/50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(var(--fg-rgb),0.1)", background: "rgba(var(--fg-rgb),0.03)" }}>
              {/* Preview */}
              <div className="relative aspect-video">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file not uploaded yet */}
                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                <button
                  onClick={() => { setPreview(null); setFile(null); setCaption(""); }}
                  className="absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center bg-black/60 text-white/80 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {/* Caption + Submit */}
              <div className="p-4">
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={120}
                  placeholder="Add a caption (optional)"
                  className="w-full bg-transparent border-b text-sm text-black/80 dark:text-white/70 placeholder:text-black/30 dark:placeholder:text-white/25 focus:outline-none focus:border-[#ff5100]/50 pb-2 mb-4 transition-colors"
                  style={{ borderColor: "rgba(var(--fg-rgb),0.1)" }}
                />
                <div className="flex items-center justify-between gap-3">
                  {error && <p role="alert" className="text-red-400 text-xs">{error}</p>}
                  <div className="flex gap-2 ml-auto">
                    <button
                      onClick={() => { setPreview(null); setFile(null); setCaption(""); setError(""); }}
                      className="px-4 py-2 rounded-xl text-xs font-medium text-black/45 dark:text-white/40 hover:text-black/70 dark:hover:text-white/70 transition-colors"
                      style={{ background: "rgba(var(--fg-rgb),0.05)" }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50 transition-all active:scale-95"
                      style={{ background: "linear-gradient(135deg, #ff5100 0%, #ff7d47 100%)" }}
                    >
                      {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      {uploading ? "Uploading…" : "Share Photo"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        )
      ) : null}

      {/* Gallery grid */}
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-5 h-5 animate-spin text-black/25 dark:text-white/20" />
        </div>
      ) : photos.length === 0 ? (
        // No "no photos yet" block: the page hides the empty card, leaving
        // just the upload prompt above for logged-in users
        null
      ) : (
        <>
        <div tabIndex={0} role="group" aria-label="Traveller photos" className={`overflow-y-auto no-scrollbar ${currentUserId ? "mt-3" : ""}`} style={{ maxHeight: "340px" }}>
        <div className="columns-2 gap-2 space-y-2">
          {photos.map((photo, i) => (
            <button
              type="button"
              key={photo.id}
              aria-label={`Open photo by ${photo.username}${photo.caption ? `: ${photo.caption}` : ""}`}
              className="block w-full text-left break-inside-avoid relative rounded-xl overflow-hidden group cursor-pointer"
              onClick={() => setOpenAt(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- traveller photos from storage, shown at their own size */}
              <img
                src={photo.url}
                alt={photo.caption || "Trail photo"}
                className="w-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
              {/* Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-5 h-5 rounded-full overflow-hidden shrink-0" style={{ background: "rgba(255,81,0,0.4)" }}>
                      {photo.avatar_id
                        ? <Image src={`/avatars/avatar-${photo.avatar_id}.png`} alt={photo.username} fill sizes="20px" className="object-cover" />
                        : <span className="w-full h-full flex items-center justify-center text-white text-[8px] font-bold">{photo.username.charAt(0).toUpperCase()}</span>}
                    </div>
                    <span className="text-white text-[11.5px] font-semibold leading-none truncate max-w-[80px]">{photo.username}</span>
                  </div>
                  <ZoomIn className="w-3.5 h-3.5 text-white/60" />
                </div>
                {photo.caption && (
                  <p className="text-white/70 text-[11.5px] mt-1 leading-snug line-clamp-2">{photo.caption}</p>
                )}
              </div>
              {/* Always there, so phones (no hover) see it too */}
              {(photo.likes > 0 || photo.comments > 0) && (
                <span className="absolute top-2 right-2 flex items-center gap-2 px-2 py-1 rounded-full bg-black/60 text-white text-[11.5px] font-semibold leading-none">
                  {photo.likes > 0 && <span className="flex items-center gap-1"><Heart className="w-3 h-3" aria-label="Likes" style={photo.liked ? { color: "#ff4d6d", fill: "#ff4d6d" } : undefined} />{photo.likes}</span>}
                  {photo.comments > 0 && <span className="flex items-center gap-1"><MessageCircle className="w-3 h-3" aria-label="Comments" />{photo.comments}</span>}
                </span>
              )}
            </button>
          ))}
        </div>
        </div>
        {photos.length > 1 && (
          <p className="text-center text-black/30 dark:text-white/25 text-[11.5px] mt-3">{photos.length} photos · scroll to see all</p>
        )}
        </>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${(openAt ?? 0) + 1} of ${count}`}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.92)" }}
          onClick={() => setOpenAt(null)}
        >
          <button
            ref={closeRef}
            aria-label="Close photo"
            className={`${VIEWER_BUTTON} top-4 right-4`}
            onClick={() => setOpenAt(null)}
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-4xl w-full max-h-[90vh] rounded-2xl overflow-y-auto overscroll-contain" onClick={(e) => e.stopPropagation()}>
            {/* The arrows sit on the photo, clear of the name and comments under it */}
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- traveller photos from storage, shown at their own size */}
              <img
                src={lightbox.url}
                alt={lightbox.caption || "Trail photo"}
                className="w-full object-contain max-h-[66vh]"
                style={{ background: "#000" }}
              />
              {count > 1 && ([[-1, "Previous photo", "left-3", ChevronLeft], [1, "Next photo", "right-3", ChevronRight]] as const).map(([step, text, side, Icon]) => (
                <button key={text} aria-label={text} className={`${VIEWER_BUTTON} top-1/2 -translate-y-1/2 ${side}`}
                  onClick={() => setOpenAt((i) => (i === null ? i : (i + step + count) % count))}>
                  <Icon className="w-5 h-5" />
                </button>
              ))}
            </div>
            <div className="px-5 py-3 flex items-center gap-3" style={{ background: "rgb(15,15,20)" }}>
              <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0" style={{ background: "rgba(255,81,0,0.3)" }}>
                {lightbox.avatar_id
                  ? <Image src={`/avatars/avatar-${lightbox.avatar_id}.png`} alt={lightbox.username} fill sizes="28px" className="object-cover" />
                  : <span className="w-full h-full flex items-center justify-center text-white text-xs font-bold">{lightbox.username.charAt(0).toUpperCase()}</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white/80 text-[13px] font-semibold truncate"><PersonName name={lightbox.username} handle={lightbox.handle} /></p>
                {lightbox.caption && <p className="text-white/70 text-xs mt-0.5">{lightbox.caption}</p>}
              </div>
              <span className="text-white/60 text-xs shrink-0">{timeAgo(lightbox.created_at)}</span>
              {!lightbox.mine && <ReportButton kind="photo" target={lightbox.id} style={{ color: "rgba(255,255,255,0.75)" }} />}
              {lightbox.mine && (
                <button
                  onClick={() => { if (confirm("Remove this photo? Its likes and comments go with it, and this can't be undone.")) handleDelete(lightbox.id); }}
                  disabled={deleting === lightbox.id}
                  className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold text-white/80 hover:text-red-400 transition-colors disabled:opacity-50"
                  style={{ background: "rgba(255,255,255,0.1)" }}
                >
                  {deleting === lightbox.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Remove
                </button>
              )}
            </div>
            <div className="dark px-5 pb-4" style={{ background: "rgb(15,15,20)" }}>
              <CommunityBar key={lightbox.id} kind="photo" id={lightbox.id} mine={lightbox.mine} signedIn={!!currentUserId}
                counts={lightbox} onCounts={(c) => setCounts(lightbox.id, c)} next={`/experiences/${slug}#community`} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
