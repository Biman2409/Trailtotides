"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { showSection } from "@/app/people/actions";
import { SECTIONS, type Section } from "@/lib/people";
import { SAY } from "@/lib/messages";

/** One switch per section of a profile: on means other people can see it. `empty`: sections with nothing in them yet. */
export default function SectionSwitches({ shown: initial, disabled, empty = [], onSaved }: { shown: Section[]; disabled?: boolean; empty?: Section[]; onSaved?: () => void }) {
  const [shown, setShown] = useState(initial);
  const flip = (key: Section, on: boolean) => setShown((l) => (on ? [...l.filter((x) => x !== key), key] : l.filter((x) => x !== key)));

  async function change(key: Section, title: string, on: boolean) {
    flip(key, on);
    const res = await showSection(key, on).catch((): { error?: string; linkOff?: boolean } => ({ error: SAY.offline }));
    if (res.error) { flip(key, !on); toast.error(res.error); return; }
    toast.success(on ? `${title}: on show.` : res.linkOff ? `${title}: hidden, and its public link is off.` : `${title}: hidden from everyone else.`);
    onSaved?.();
  }

  return (
    <ul className={`grid sm:grid-cols-2 gap-x-8 ${disabled ? "opacity-50" : ""}`}>
      {SECTIONS.map((s) => (
        <li key={s.key} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          <label className={`flex items-center justify-between gap-4 min-h-[60px] py-2 ${disabled ? "" : "cursor-pointer"}`}>
            <span>
              <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{s.title}</span>
              <span className="block text-[13px] leading-snug" style={{ color: "var(--text-secondary)" }}>{shown.includes(s.key) && empty.includes(s.key) ? "Nothing here yet, so it doesn't show." : s.body}</span>
            </span>
            <Switch checked={shown.includes(s.key)} disabled={disabled} onCheckedChange={(on) => change(s.key, s.title, on)} className="shrink-0" />
          </label>
        </li>
      ))}
    </ul>
  );
}
