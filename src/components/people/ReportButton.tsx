"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { sendReport } from "@/app/people/actions";
import { MAX_REPORT, REPORT_REASONS, type ReportKind, type ReportReason } from "@/lib/people";
import { hasSession } from "@/lib/signedIn";
import { loginHref } from "@/lib/loginHref";
import { SAY } from "@/lib/messages";

const WHAT: Record<ReportKind, string> = { profile: "this person", request: "this request", photo: "this photo", review: "this review", comment: "this comment", message: "this message", company: "this post", group_message: "this message" };

interface DialogProps { kind: ReportKind; target: string; open: boolean; onClose: (sent: { blocked: boolean } | null) => void }

export function ReportDialog({ kind, target, open, onClose }: DialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (!reason) { setError("Pick the reason that fits best."); return; }
    setSending(true); setError("");
    const res = await sendReport({ kind, target, reason, details, alsoBlock }).catch(() => ({ error: SAY.offline }));
    setSending(false);
    if (res.error) { setError(res.error); return; }
    toast.success(alsoBlock ? "Reported and blocked. Our team will take a look." : "Thanks for flagging it. Our team will take a look.");
    setReason(null); setDetails("");
    onClose({ blocked: alsoBlock });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !sending) onClose(null); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", color: "var(--text-primary)" }}>
        <DialogTitle className="text-lg font-bold">Report {WHAT[kind]}</DialogTitle>
        <DialogDescription className="text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Only our team sees this. We never tell anyone who reported them.
        </DialogDescription>
        <div role="radiogroup" aria-label="Reason" className="space-y-1.5">
          {REPORT_REASONS.map((r) => (
            <label key={r.key} className="flex items-center gap-3 min-h-11 px-3.5 rounded-xl cursor-pointer text-[14px]" style={{ border: `1px solid ${reason === r.key ? "#ff5100" : "var(--border-subtle)"}` }}>
              <input type="radio" name="report-reason" checked={reason === r.key} onChange={() => { setReason(r.key); setError(""); }} className="accent-[#ff5100]" />
              {r.label}
            </label>
          ))}
        </div>
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={MAX_REPORT} rows={3} aria-label="Details, optional" placeholder="Anything that helps us understand (optional)"
          className="w-full rounded-xl px-3.5 py-2.5 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }} />
        <label className="flex items-start gap-3 text-[13.5px] cursor-pointer">
          <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="accent-[#ff5100] mt-1" />
          <span>Block them too. You won&apos;t be able to open each other&apos;s profiles or ask to be mates, and you won&apos;t share groups any more.</span>
        </label>
        {error && <p role="alert" className="text-[13px] text-red-500">{error}</p>}
        <button type="button" onClick={send} disabled={sending} className="h-11 rounded-full text-[14px] font-semibold text-[#1c1814] inline-flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: "#ff5100" }}>
          {sending && <Loader2 className="w-4 h-4 animate-spin" />}Send report
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** A small flag beside someone else's post */
export default function ReportButton({ kind, target, className = "", style }: { kind: ReportKind; target: string; className?: string; style?: CSSProperties }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Report ${WHAT[kind]}`} title={`Report ${WHAT[kind]}`} onClick={async () => { if (await hasSession()) setOpen(true); else router.push(loginHref()); }}
        className={`shrink-0 w-9 h-9 grid place-items-center rounded-full opacity-70 hover:opacity-100 transition-opacity ${className}`} style={style ?? { color: "var(--text-secondary)" }}>
        <Flag className="w-3.5 h-3.5" />
      </button>
      {open && <ReportDialog kind={kind} target={target} open onClose={() => setOpen(false)} />}
    </>
  );
}
