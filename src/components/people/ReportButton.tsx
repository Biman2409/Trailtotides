"use client";

import dynamic from "next/dynamic";
import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { REPORT_WHAT, type ReportKind } from "@/lib/people";
import { hasSession } from "@/lib/signedIn";
import { loginHref } from "@/lib/loginHref";

/** The report form, fetched when someone opens it */
export const ReportDialog = dynamic(() => import("./ReportDialog"), { ssr: false });

/** A small flag beside someone else's post */
export default function ReportButton({ kind, target, className = "", style }: { kind: ReportKind; target: string; className?: string; style?: CSSProperties }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Report ${REPORT_WHAT[kind]}`} title={`Report ${REPORT_WHAT[kind]}`} onClick={async () => { if (await hasSession()) setOpen(true); else router.push(loginHref()); }}
        className={`shrink-0 w-9 h-9 grid place-items-center rounded-full opacity-70 hover:opacity-100 transition-opacity ${className}`} style={style ?? { color: "var(--text-secondary)" }}>
        <Flag className="w-3.5 h-3.5" />
      </button>
      {open && <ReportDialog kind={kind} target={target} open onClose={() => setOpen(false)} />}
    </>
  );
}
