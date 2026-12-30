"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Stamp, X } from "lucide-react";
import { toast } from "sonner";
import { askTogether, removeTogether } from "@/app/trail-mates/actions";
import { SAY } from "@/lib/messages";

/** On a mate's profile, beside an adventure you've both done: were you there together? */
export function AskTogether({ username, slug, adventure, first }: { username: string; slug: string; adventure: string; first: string }) {
  const [state, setState] = useState<"" | "busy" | "asked">("");
  async function ask() {
    setState("busy");
    const res = await askTogether({ username, slug }).catch(() => ({ error: SAY.offline }));
    if (res.error) { toast.error(res.error); setState(""); return; }
    toast.success(`Asked. If ${first} says yes, it's stamped on both your profiles.`);
    setState("asked");
  }
  return (
    <button type="button" onClick={ask} disabled={!!state} className="inline-flex items-center gap-2 min-h-10 px-3.5 rounded-full text-[13.5px] font-semibold disabled:opacity-70" style={{ border: "1px dashed rgba(255,81,0,0.5)", color: "var(--accent-ink)" }}>
      <Stamp className="w-4 h-4" />{state === "asked" ? `Asked about ${adventure}` : `Did ${adventure} together?`}
    </button>
  );
}

export function RemoveTogether({ id, adventure }: { id: string; adventure: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  async function remove() {
    const res = await removeTogether(id).catch(() => ({ error: SAY.offline }));
    if (res.error) toast.error(res.error); else { toast.success("Stamp removed from both your profiles."); router.refresh(); }
  }
  return sure
    ? <span className="flex gap-1 text-[12.5px]"><button type="button" onClick={remove} className="h-9 px-3 rounded-full bg-red-600 text-white font-semibold">Remove</button><button type="button" onClick={() => setSure(false)} className="h-9 px-3 rounded-full" style={{ color: "var(--text-secondary)" }}>Keep</button></span>
    : <button type="button" onClick={() => setSure(true)} aria-label={`Remove the ${adventure} stamp`} className="w-9 h-9 shrink-0 grid place-items-center rounded-full" style={{ color: "var(--text-tertiary)" }}><X className="w-4 h-4" /></button>;
}
