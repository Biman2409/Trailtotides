"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { savePrivacy } from "@/app/people/actions";
import { VISIBILITY, type Section, type Visibility } from "@/lib/people";
import { SAY } from "@/lib/messages";
import SectionSwitches from "./SectionSwitches";

/** Above the preview of your own profile: who can open it, and which sections they get. The preview follows each change. */
export default function ProfileControls({ visibility, shown, empty, linkOn }: { visibility: Visibility; shown: Section[]; empty: Section[]; linkOn: boolean }) {
  const router = useRouter();
  const [now, setNow] = useState(visibility);
  const [, refresh] = useTransition();
  const update = () => refresh(() => router.refresh());

  async function choose(v: Visibility) {
    const before = now;
    if (v === before) return;
    setNow(v);
    const res = await savePrivacy({ visibility: v }).catch((): { error?: string; linkOff?: boolean } => ({ error: SAY.offline }));
    if (res.error) { setNow(before); toast.error(res.error); return; }
    toast.success(v !== "private" ? (v === "mates" ? "Only your Trail Mates can see your profile." : "Other members can now open your profile.") : res.linkOff ? "Your profile is private, and your passport's public link is off." : "Your profile is private.");
    update();
  }

  async function closeLink() {
    const res = await savePrivacy({ passportLink: false }).catch(() => ({ error: SAY.offline }));
    if (res.error) { toast.error(res.error); return; }
    toast.success("Your passport's public link is off.");
    update();
  }

  return (
    <section aria-label="What others can see" className="rounded-2xl p-5 sm:p-6 space-y-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
      <div>
        <h2 className="text-lg font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>Who can see your profile</h2>
        <div role="radiogroup" aria-label="Who can see your profile" className="mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)" }}>
          {VISIBILITY.map((v) => (
            <label key={v.key} className="min-h-11 px-2 grid place-items-center text-center rounded-lg text-[13.5px] leading-tight font-semibold cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#ff5100]" style={now === v.key ? { background: "#ff5100", color: "#1c1814" } : { color: "var(--text-secondary)" }}>
              <input type="radio" name="who" className="sr-only" checked={now === v.key} onChange={() => choose(v.key)} />{v.title}
            </label>
          ))}
        </div>
        <p className="mt-2.5 text-[13.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>{VISIBILITY.find((v) => v.key === now)!.body}</p>
      </div>
      <div>
        <h3 className="text-[15px] font-semibold" style={{ color: "var(--text-primary)" }}>What&apos;s on it</h3>
        <p className="text-[13.5px] mb-1" style={{ color: "var(--text-secondary)" }}>{now === "private" ? "Your profile is private, so none of this shows." : "Switch off anything you'd rather keep to yourself."}</p>
        <SectionSwitches shown={shown} empty={empty} disabled={now === "private"} onSaved={update} />
      </div>
      {linkOn && (now === "private" || !shown.includes("passport")) && (
        <p role="status" className="rounded-xl px-4 py-3 text-[13.5px] leading-relaxed" style={{ background: "rgba(255,81,0,0.08)", color: "var(--text-primary)" }}>
          Your passport&apos;s public link is still on, so anyone who has it can see your passport.{" "}
          <button type="button" onClick={closeLink} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Turn the link off</button>
        </p>
      )}
    </section>
  );
}
