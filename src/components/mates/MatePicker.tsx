"use client";

import { Check } from "lucide-react";
import PersonFace from "@/components/people/PersonFace";
import type { Invitee } from "@/lib/mates";

/** Tick the mates to bring along */
export default function MatePicker({ mates, chosen, onChange, room }: { mates: Invitee[]; chosen: string[]; onChange: (next: string[]) => void; room: number }) {
  const full = chosen.length >= room;
  return (
    <ul className="max-h-64 overflow-y-auto -mx-1 px-1 space-y-1">
      {mates.map(({ face, state }) => {
        const on = chosen.includes(face.username), off = state !== "free" || (full && !on);
        return (
          <li key={face.username}>
            <label className={`flex items-center gap-3 min-h-12 px-2 rounded-xl has-[:focus-visible]:ring-2 ring-[#ff5100]/60 ${off ? "" : "cursor-pointer hover:bg-[var(--bg-card-hover)]"}`} style={on ? { background: "rgba(255,81,0,0.1)" } : undefined}>
              <input type="checkbox" className="sr-only" checked={on} disabled={off} onChange={() => onChange(on ? chosen.filter((u) => u !== face.username) : [...chosen, face.username])} />
              <PersonFace {...face} size={34} />
              <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold" style={{ color: off ? "var(--text-tertiary)" : "var(--text-primary)" }}>{face.name}</span>
              {state === "free"
                ? <span aria-hidden className="w-5 h-5 shrink-0 rounded-md grid place-items-center" style={on ? { background: "#ff5100", color: "#1c1814" } : { border: "1.5px solid var(--border-default)", opacity: off ? 0.4 : 1 }}>{on && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
                : <span className="shrink-0 text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>{state === "in" ? "In the group" : "Invited"}</span>}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
