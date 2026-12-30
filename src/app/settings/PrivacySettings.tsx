"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Section } from "@/app/profile/ProfileForm";
import { savePrivacy } from "@/app/people/actions";
import { personHref, VISIBILITY, type Visibility } from "@/lib/people";
import { SAY } from "@/lib/messages";

/** Who can open your profile. Private until you say otherwise. */
export default function PrivacySettings({ initial, username }: { initial: { visibility: Visibility; showWishlist: boolean }; username: string | null }) {
  const [saved, setSaved] = useState(initial);

  async function save(change: Partial<typeof saved>, done: string) {
    const before = saved;
    setSaved({ ...saved, ...change });
    const res = await savePrivacy(change).catch(() => ({ error: SAY.offline }));
    if (res.error) { setSaved(before); toast.error(res.error); } else toast.success(done);
  }

  return (
    <div id="privacy" className="scroll-mt-28">
      <Section title="Who can see your profile" subtitle="Your profile shows your name, passport, badges, capability scores, photos, reviews and stories.">
        <div role="radiogroup" aria-label="Who can see your profile" className="space-y-2">
          {VISIBILITY.map((v) => {
            const on = saved.visibility === v.key;
            return (
              <label key={v.key} className="flex items-start gap-3 p-4 rounded-xl cursor-pointer" style={{ border: `1px solid ${on ? "#ff5100" : "var(--border-subtle)"}`, background: on ? "rgba(255,81,0,0.06)" : undefined }}>
                <input type="radio" name="visibility" checked={on} className="mt-1 accent-[#ff5100]"
                  onChange={() => save({ visibility: v.key }, v.key === "private" ? "Your profile is private." : v.key === "mates" ? "Only your Trail Mates can see your profile." : "Other members can now open your profile.")} />
                <span>
                  <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{v.title}</span>
                  <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>{v.body}</span>
                </span>
              </label>
            );
          })}
        </div>
        <label className={`flex items-start justify-between gap-4 mt-5 ${saved.visibility === "private" ? "opacity-50" : "cursor-pointer"}`}>
          <span>
            <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Show my wishlist too</span>
            <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>To the same people. Handy for spotting treks you both want to do.</span>
          </span>
          <Switch checked={saved.showWishlist} disabled={saved.visibility === "private"} onCheckedChange={(on) => save({ showWishlist: on }, on ? "Your wishlist is on your profile." : "Your wishlist is yours alone.")} className="mt-0.5 shrink-0" />
        </label>
        <p className="text-[13px] mt-5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Your health answers, email, phone number and private trip notes are never shown to other members, whatever you choose.
          {username && <> <Link href={personHref(username)} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>See your profile as others do</Link></>}
        </p>
      </Section>
    </div>
  );
}
