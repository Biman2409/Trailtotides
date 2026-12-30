"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SAY } from "@/lib/messages";
import { declineInvite } from "../actions";

export default function Decline({ code, group }: { code: string; group: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function decline() {
    setBusy(true);
    const res = await declineInvite(code).catch(() => ({ error: SAY.offline }));
    if (res.error) { setBusy(false); toast.error(res.error); return; }
    toast.success("Invite turned down. They won't be told.");
    router.refresh();
  }
  return <button type="button" onClick={decline} disabled={busy} aria-label={`Turn down ${group}`} className="shrink-0 inline-flex items-center justify-center h-10 px-4 rounded-full text-[13.5px] font-semibold disabled:opacity-60" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>No thanks</button>;
}
