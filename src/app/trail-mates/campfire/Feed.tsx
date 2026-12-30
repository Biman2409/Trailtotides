"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { CampfireItem, CampfirePage } from "@/lib/mates";
import { SAY } from "@/lib/messages";
import { moreCampfire } from "../actions";
import CampfireCard from "./CampfireCard";

const key = (i: CampfireItem) => `${i.kind}-${i.id}`;

export default function Feed({ first }: { first: CampfirePage }) {
  const [items, setItems] = useState(first.items);
  const [next, setNext] = useState(first.next);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function more() {
    if (!next || busy) return;
    setBusy(true); setError("");
    const res: { error?: string } & Partial<CampfirePage> = await moreCampfire(next).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    // Photos from the end of a set can come round again on the next page
    const seen = new Set(items.map(key)), pictures = new Set(items.filter((i) => i.kind === "photo").flatMap((i) => i.images ?? []));
    setItems([...items, ...(res.items ?? []).filter((i) => !seen.has(key(i)) && !(i.kind === "photo" && i.images?.every((x) => pictures.has(x))))]);
    setNext(res.next ?? null);
  }

  return (
    <>
      <ul className="space-y-4">{items.map((i) => <CampfireCard key={key(i)} item={i} />)}</ul>
      {next && <button type="button" onClick={more} disabled={busy} className="mt-6 mx-auto flex items-center justify-center gap-2 h-11 px-6 rounded-full text-[14px] font-semibold disabled:opacity-60" style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}Show older</button>}
      {error && <p role="alert" className="mt-3 text-center text-[13.5px] text-red-500">{error}</p>}
    </>
  );
}
