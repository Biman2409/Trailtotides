"use client";

import dynamic from "next/dynamic";

/** The radar for pages where it sits further down: it and its animation library load after the page
 *  itself, so they don't hold back the photo at the top. Its space is kept meanwhile. */
const LazyAceRadar = dynamic(() => import("./AceRadar"), {
  ssr: false,
  loading: () => <div aria-hidden className="w-full max-w-[320px] mx-auto aspect-square" />,
});

export default LazyAceRadar;
