"use client";

import { useEffect, useState, type CSSProperties } from "react";
import PersonName from "./PersonName";

/** A story's author, linked when their profile is open to this reader. Asked for after the page
 *  loads, because the page itself is cached and the same for everyone. */
export default function StoryAuthor({ slug, name, style }: { slug: string; name: string; style?: CSSProperties }) {
  const [handle, setHandle] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/people/author?story=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (live) setHandle(d?.handle ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [slug]);
  return <PersonName name={name} handle={handle} style={style} />;
}
