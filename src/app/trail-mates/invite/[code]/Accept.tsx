"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import AdultTick from "@/components/people/AdultTick";
import { chatHref } from "@/lib/mates";
import { ADULTS_ONLY } from "@/lib/people";
import { announceEarned } from "@/lib/awardXP";
import { SAY } from "@/lib/messages";
import { acceptInviteLink } from "../../linkActions";

export default function Accept({ code, first, username, adult, isPrivate }: { code: string; first: string; username: string; adult: boolean; isPrivate: boolean }) {
  const router = useRouter();
  const [over18, setOver18] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept(e: React.FormEvent) {
    e.preventDefault();
    if (!adult && !over18) { setError(ADULTS_ONLY); return; }
    setBusy(true); setError("");
    const res = await acceptInviteLink({ code, adult: over18 || undefined }).catch(() => ({ error: SAY.offline }));
    if (res.error) { setBusy(false); setError(res.error); return; }
    toast.success(`You and ${first} are Trail Mates.`);
    announceEarned("mate");
    window.dispatchEvent(new Event("ttt:mates"));
    router.push(chatHref(username));
  }

  return (
    <form onSubmit={accept} className="mt-6 text-left space-y-4">
      {!adult && <AdultTick checked={over18} onChange={(on) => { setOver18(on); setError(""); }} />}
      <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-2 h-12 rounded-full text-[15px] font-semibold text-[#1c1814] disabled:opacity-60" style={{ background: "#ff5100" }}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}{isPrivate ? "Open to mates and join" : "Become Trail Mates"}</button>
      {error && <p role="alert" className="text-[13.5px] text-red-500">{error}</p>}
      <p className="text-[13px] leading-relaxed text-center" style={{ color: "var(--text-tertiary)" }}>
        {first} will see your name and picture.{isPrivate && " Your profile is private now, and joining opens it to your Trail Mates. You can change that in Settings."}
      </p>
    </form>
  );
}
