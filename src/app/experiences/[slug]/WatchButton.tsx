"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing } from "lucide-react";
import { toast } from "sonner";
import { TRIP_ALERTS } from "@/lib/features";
import { loginHref } from "@/lib/loginHref";
import { shortDate } from "@/lib/operatorCompare";
import { track } from "@/lib/analytics";

type Watch = { id: string; slug: string; start_date: string | null };

/** "Email me if this changes": the trek's prices and dates, or one start date when it's picked */
export default function WatchButton({ slug, date }: { slug: string; date?: string }) {
  const [watches, setWatches] = useState<Watch[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const load = () => fetch("/api/watches").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.watches) setWatches(d.watches); }).catch(() => {});
  useEffect(() => { if (TRIP_ALERTS) load(); }, []);
  if (!TRIP_ALERTS) return null;

  const mine = watches.find((w) => w.slug === slug && (w.start_date ?? undefined) === date);
  const what = date ? `${shortDate(date)}` : "prices or dates";

  async function toggle() {
    setBusy(true);
    try {
      if (mine) {
        await fetch(`/api/watches?id=${mine.id}`, { method: "DELETE" });
        toast("Alert removed");
      } else {
        const r = await fetch("/api/watches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, date: date ?? null }) });
        if (r.status === 401) { toast.error("Log in to get an email when this changes.", { action: { label: "Log in", onClick: () => router.push(loginHref()) } }); return; }
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { toast.error(d.error ?? "We couldn't set that alert. Please try again."); return; }
        toast.success(`We'll email you if ${date ? `the ${what} batches change` : `${what} change`}.`, { description: "We check once a day." });
        track("trip_watch", { slug, dated: !!date });
      }
      await load();
    } catch { toast.error("We couldn't set that alert. Please try again."); } finally { setBusy(false); }
  }

  const Icon = mine ? BellRing : Bell;
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={!!mine}
      className="inline-flex items-center gap-1.5 rounded-full px-3.5 min-h-10 text-[13px] font-semibold transition-colors hover:border-[#ff5100] disabled:opacity-60"
      style={{ border: "1px solid var(--border)", color: mine ? "var(--accent-ink)" : "var(--text-secondary)" }}>
      <Icon className="w-4 h-4" aria-hidden />
      {mine ? `Watching ${date ? what : "this trek"}` : `Email me if ${what} ${date ? "changes" : "change"}`}
    </button>
  );
}
