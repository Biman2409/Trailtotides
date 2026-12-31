"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { COMPASS_ASK_EVENT } from "@/lib/compass";

const ChatBubble = dynamic(() => import("./ChatBubble"), { ssr: false });

/** The Compass.AI chat, loaded once the page has settled so it doesn't hold the page back. Asked
 *  something sooner (the home page's search bar), it loads at once and gets the question then. */
export default function LazyChatBubble() {
  const [show, setShow] = useState(false);
  const asked = useRef<string[]>([]);
  const ready = useRef(false);

  useEffect(() => {
    const onAsk = (e: Event) => {
      if (ready.current) return; // the chat hears it itself
      asked.current.push((e as CustomEvent<string>).detail);
      setShow(true);
    };
    window.addEventListener(COMPASS_ASK_EVENT, onAsk);
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => { timer = setTimeout(() => setShow(true), 1500); };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
    return () => {
      window.removeEventListener(COMPASS_ASK_EVENT, onAsk);
      window.removeEventListener("load", settle);
      clearTimeout(timer);
    };
  }, []);

  const onReady = useCallback(() => {
    ready.current = true;
    for (const text of asked.current.splice(0)) window.dispatchEvent(new CustomEvent<string>(COMPASS_ASK_EVENT, { detail: text }));
  }, []);

  return show ? <ChatBubble onReady={onReady} /> : null;
}
