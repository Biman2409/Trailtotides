"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { inviteMates } from "@/app/trail-mates/actions";
import type { Invitee } from "@/lib/mates";
import { SAY } from "@/lib/messages";
import MatePicker from "./MatePicker";

/** On a group's page: ask Trail Mates in with a chat message, no link to copy */
export default function InviteMates({ code, mates, room }: { code: string; mates: Invitee[]; room: number }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const free = mates.some((m) => m.state === "free");

  async function send() {
    setBusy(true); setError("");
    const res: { error?: string; missed?: number } = await inviteMates({ code, to: chosen }).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    if (res.missed) setError("Some invites didn't go. Give it a minute, then try again."); else toast.success(chosen.length === 1 ? "Invite sent. It's in your chat." : "Invites sent. They're in your chats.");
    setChosen([]);
    router.refresh();
  }

  return (
    <div className="mb-6 pb-6" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
      <h2 className="t-text text-lg font-bold mb-2">Invite your Trail Mates</h2>
      <MatePicker mates={mates} chosen={chosen} onChange={setChosen} room={room} />
      {free && (
        <button type="button" onClick={send} disabled={busy || !chosen.length} className="mt-3 w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold text-[#1c1814] bg-[#ff5100] disabled:opacity-50">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}{chosen.length > 1 ? `Send ${chosen.length} invites` : "Send invite"}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-[13.5px] text-red-500">{error}</p>}
    </div>
  );
}
