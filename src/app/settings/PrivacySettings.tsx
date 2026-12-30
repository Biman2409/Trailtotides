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

/** Who can open your profile. Private until you say otherwise. */
export default function PrivacySettings({ initial, username, adult: alreadyAdult }: { initial: { visibility: Visibility; showWishlist: boolean; mateEmails: boolean }; username: string | null; adult: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [adult, setAdult] = useState(alreadyAdult);
  // The choice waiting for the 18 or over tick
  const [wanted, setWanted] = useState<Visibility | null>(null);
  const [over18, setOver18] = useState(false);
  const [error, setError] = useState("");

  function choose(v: Visibility, confirmed = adult) {
    if (v !== "private" && !confirmed) { setWanted(v); return; }
    setWanted(null); setError("");
    save({ visibility: v }, v === "private" ? "Your profile is private." : v === "mates" ? "Only your Trail Mates can see your profile." : "Other members can now open your profile.");
  }

  async function save(change: Partial<typeof saved>, done: string) {
    const before = saved;
    setSaved({ ...saved, ...change });
    const res = await savePrivacy({ ...change, adult: over18 || undefined }).catch(() => ({ error: SAY.offline }));
    if (res.error) { setSaved(before); toast.error(res.error); return; }
    if (over18 && change.visibility && change.visibility !== "private") setAdult(true);
    toast.success(done);
  }

  return (
    <div id="privacy" className="scroll-mt-28">
      <Section title="Who can see your profile" subtitle="Your profile shows your name, passport, badges, capability scores, photos, reviews and stories.">
        <div role="radiogroup" aria-label="Who can see your profile" className="space-y-2">
          {VISIBILITY.map((v) => {
            const on = (wanted ?? saved.visibility) === v.key;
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
        {wanted && (
          <form className="mt-3 rounded-xl p-4 space-y-3" style={{ border: "1px solid var(--border-default)" }}
            onSubmit={(e) => { e.preventDefault(); if (over18) choose(wanted, true); else setError(ADULTS_ONLY); }}>
            <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />
            {error && <p role="alert" className="text-[13.5px] text-red-500">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814]" style={{ background: "#ff5100" }}>Open my profile</button>
              <button type="button" onClick={() => { setWanted(null); setOver18(false); setError(""); }} className="h-11 px-5 rounded-full text-[14px] font-semibold" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>Keep it private</button>
            </div>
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
            <span className="block text-[13px] mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>Trail Mate requests, invites and messages, plus likes, comments and kudos on what you share. A few a day at most, piled into one where we can, and never what anyone wrote.</span>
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
