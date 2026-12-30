import Link from "next/link";
import type { CSSProperties } from "react";
import { personHref } from "@/lib/people";

/** A name on something someone posted. It's a link only when `handle` came with it, which the
 *  server sends when this viewer may open that profile. */
export default function PersonName({ name, handle, className = "", style }: { name: string; handle?: string | null; className?: string; style?: CSSProperties }) {
  if (!handle) return <span className={className} style={style}>{name}</span>;
  return (
    <Link href={personHref(handle)} title={`See ${name}'s profile`} className={`underline decoration-[#ff5100]/40 underline-offset-[3px] hover:decoration-[#ff5100] ${className}`} style={style}>
      {name}
    </Link>
  );
}
