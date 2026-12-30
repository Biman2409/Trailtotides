"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Section } from "@/app/profile/ProfileForm";
import { savePrivacy } from "@/app/people/actions";
import { ADULTS_ONLY, personHref, VISIBILITY, type Visibility } from "@/lib/people";
import AdultTick from "@/components/people/AdultTick";
import { SAY } from "@/lib/messages";

/** Who can open your profile. Open to members until you say otherwise. */
export default function PrivacySettings({ initial, username, adult: alreadyAdult }: { initial: { visibility: Visibility; showWishlist: boolean; mateEmails: boolean }; username: string | null; adult: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [adult, setAdult] = useState(alreadyAdult);
  const [over18, setOver18] = useState(false);
  const [error, setError] = useState("");

  function choose(v: Visibility) {
    save({ visibility: v }, v === "private" ? "Your profile is private." : v === "mates" ? "Only your Trail Mates can see your profile." : "Other members can now open your profile.");
  }

  async function confirmAge() {
    if (!over18) { setError(ADULTS_ONLY); return; }
    const res = await savePrivacy({ adult: true }).catch(() => ({ error: SAY.offline }));
    if (res.error) { setError(res.error); return; }
    setAdult(true);
    toast.success("Thanks. Trail Mates and chat are all yours.");
  }

  async function save(change: Partial<typeof saved>, done: string) {
    const before = saved;
    setSaved({ ...saved, ...change });
    const res = await savePrivacy(change).catch(() => ({ error: SAY.offline }));
    if (res.error) { setSaved(before); toast.error(res.error); return; }
    toast.success(done);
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
                  onChange={() => choose(v.key)} />
                <span>
                  <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{v.title}</span>
                  <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>{v.body}</span>
                </span>
              </label>
            );
          })}
        </div>
        {!adult && (
          <form className="mt-3 rounded-xl p-4 space-y-3" style={{ border: "1px solid var(--border-default)" }} onSubmit={(e) => { e.preventDefault(); confirmAge(); }}>
            <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />
            {error && <p role="alert" className="text-[13.5px] text-red-500">{error}</p>}
            <button type="submit" className="h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814]" style={{ background: "#ff5100" }}>Confirm</button>
            <p className="text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>Under 18? Please set your profile to Private.</p>
          </form>
        )}
        <label className={`flex items-start justify-between gap-4 mt-5 ${saved.visibility === "private" ? "opacity-50" : "cursor-pointer"}`}>
          <span>
            <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Show my wishlist too</span>
            <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>To the same people. Handy for spotting treks you both want to do.</span>
          </span>
          <Switch checked={saved.showWishlist} disabled={saved.visibility === "private"} onCheckedChange={(on) => save({ showWishlist: on }, on ? "Your wishlist is on your profile." : "Your wishlist is yours alone.")} className="mt-0.5 shrink-0" />
        </label>
        <label className="flex items-start justify-between gap-4 mt-5 cursor-pointer">
          <span>
            <span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Email me when something happens</span>
            <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>Trail Mate requests, invites and messages, plus likes, comments and kudos on what you share. They come as it happens, and never say what anyone wrote.</span>
          </span>
          <Switch checked={saved.mateEmails} onCheckedChange={(on) => save({ mateEmails: on }, on ? "We'll email you when something's waiting." : "No more activity emails. It all stays on your News page.")} className="mt-0.5 shrink-0" />
        </label>
        <p className="text-[13px] mt-5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Your health answers, email, phone number and private trip notes are never shown to other members, whatever you choose.
          {username && <> <Link href={personHref(username)} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>See your profile as others do</Link></>}
        </p>
      </Section>
    </div>
  );
}
