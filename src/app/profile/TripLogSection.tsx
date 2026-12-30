"use client";

import { useEffect, useRef, useState } from "react";
import { useTripLog } from "@/contexts/TripLogContext";
import { adventures } from "@/lib/data";
import { pastDay, todayHere, type Trip } from "@/lib/userLists";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { X, Mountain } from "lucide-react";

/** The day they did it. Saves itself once it's a real day that isn't in the future. */
function TripDate({ trip, name }: { trip: Trip; name: string }) {
  const { markDone } = useTripLog();
  const [value, setValue] = useState(trip.date);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { setValue(trip.date); }, [trip.date]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    const day = pastDay(next, todayHere());
    if (!day || day === trip.date) return;
    // Typing a date passes through others on the way
    timer.current = setTimeout(async () => {
      if (await markDone(trip.slug, day)) toast.success("Date saved. Your passport has it too.");
      else { setValue(trip.date); toast.error("That date didn't save. Please try again."); }
    }, 800);
  }

  return (
    <input
      type="date"
      value={value}
      min="1950-01-01"
      max={todayHere()}
      onChange={(e) => change(e.target.value)}
      onBlur={() => { if (!pastDay(value, todayHere())) setValue(trip.date); }}
      aria-label={`When you did ${name}`}
      className="mt-0.5 h-7 max-w-full rounded-md px-1.5 -ml-1.5 text-[12.5px] bg-transparent transition-colors hover:bg-[var(--bg-card)] focus-visible:bg-[var(--bg-card)]"
      style={{ color: "var(--text-tertiary)" }}
    />
  );
}

export default function TripLogSection() {
  const { log, unmark, loading } = useTripLog();

  const entries = log
    .flatMap((entry) => { const a = adventures.find((x) => x.slug === entry.slug); return a ? [{ entry, a }] : []; })
    // Latest first, as in the passport; trips on the same day go by name
    .sort((x, y) => y.entry.date.localeCompare(x.entry.date) || x.a.name.localeCompare(y.a.name));

  if (loading) return null;

  if (entries.length === 0) {
    return (
      <div className="rounded-xl px-4 py-6 text-center" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
        <Mountain className="w-5 h-5 mx-auto mb-2" style={{ color: "var(--text-muted)", opacity: 0.15 }} />
        <p className="text-[13px]" style={{ color: "var(--text-tertiary)" }}>No adventures logged yet. Been on one? Tap Done on its page.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[12.5px] mb-2" style={{ color: "var(--text-tertiary)" }}>Tap a date to set the day you went. Your passport uses it.</p>
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border-subtle)" }}>
      {entries.map(({ entry, a }, i) => (
        <div
          key={entry.slug}
          className="flex items-center gap-3 px-3 py-2.5 transition-colors group"
          style={i < entries.length - 1 ? { borderBottom: "1px solid var(--border-subtle)" } : {}}
        >
          <div className="w-10 h-10 rounded-lg overflow-hidden relative shrink-0">
            <Image src={a.heroImage} alt={a.name} fill sizes="40px" className="object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <Link href={`/experiences/${a.slug}`} className="text-[14px] font-medium hover:text-[#ff5100] transition-colors leading-snug line-clamp-1" style={{ color: "var(--text-secondary)" }}>
              {a.name}
            </Link>
            <TripDate trip={entry} name={a.name} />
          </div>
          <button
            onClick={async () => { if (!(await unmark(entry.slug))) toast.error("Your log didn't update. Please try again."); }}
            aria-label={`Remove ${a.name} from completed`}
            className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all hover:bg-red-500/20 hover:text-red-400"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      ))}
      </div>
    </div>
  );
}
