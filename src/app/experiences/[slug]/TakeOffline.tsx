"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { track } from "@/lib/analytics";

const TakeOfflineDialog = dynamic(() => import("./TakeOfflineDialog"), { ssr: false });

/** Opens the three steps that put a trek's trail on a phone for use without signal */
export default function TakeOffline({ slug, name, from, className, style, children }: {
  slug: string;
  name: string;
  from: "hero" | "glance";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" aria-haspopup="dialog" className={className} style={style}
        onClick={() => { track("offline_open", { slug, from }); setOpen(true); }}>{children}</button>
      {open && <TakeOfflineDialog slug={slug} name={name} from={from} onClose={() => { setOpen(false); setTimeout(() => button.current?.focus(), 0); }} />}
    </>
  );
}
