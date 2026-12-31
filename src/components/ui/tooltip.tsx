"use client";

import { cloneElement, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";

// The site's hover labels. They only repeat what a button's aria-label says, so a small component
// does: shown on hover and keyboard focus, hidden on a click, Escape or scroll. Touch never sees them.
//   <Tooltip><TooltipTrigger asChild><button/></TooltipTrigger><TooltipContent>…</TooltipContent></Tooltip>

type Ctx = { id: string; anchor: HTMLElement | null; show: (el: HTMLElement) => void; hide: () => void };
const TooltipContext = createContext<Ctx | null>(null);
const useTip = () => {
  const c = useContext(TooltipContext);
  if (!c) throw new Error("Tooltip parts go inside <Tooltip>");
  return c;
};

export function Tooltip({ children }: { children: ReactNode }) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const hide = useCallback(() => setAnchor(null), []);
  return <TooltipContext.Provider value={{ id, anchor, show: setAnchor, hide }}>{children}</TooltipContext.Provider>;
}

type Handlers = {
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (e: PointerEvent<HTMLElement>) => void;
  onPointerDown?: (e: PointerEvent<HTMLElement>) => void;
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: (e: FocusEvent<HTMLElement>) => void;
  "aria-describedby"?: string;
};

/** Wraps one element (a button), which keeps its own handlers */
export function TooltipTrigger({ children }: { asChild?: boolean; children: ReactElement<Handlers> }) {
  const { id, anchor, show, hide } = useTip();
  const p = children.props;
  return cloneElement(children, {
    onPointerEnter: (e) => { p.onPointerEnter?.(e); if (e.pointerType !== "touch") show(e.currentTarget); },
    onPointerLeave: (e) => { p.onPointerLeave?.(e); hide(); },
    onPointerDown: (e) => { p.onPointerDown?.(e); hide(); },
    onFocus: (e) => { p.onFocus?.(e); if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget); },
    onBlur: (e) => { p.onBlur?.(e); hide(); },
    "aria-describedby": anchor ? id : p["aria-describedby"],
  });
}

export function TooltipContent({ side = "top", sideOffset = 0, children }: { side?: "top" | "bottom"; sideOffset?: number; children: ReactNode }) {
  const { id, anchor, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number; arrow: number; below: boolean } | null>(null);

  // Centred on the button, inside the screen, and on the other side when there's no room
  useLayoutEffect(() => {
    const tip = ref.current;
    if (!anchor || !tip) return;
    const b = anchor.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = sideOffset + 6;
    const below = side === "bottom" ? b.bottom + gap + h <= window.innerHeight || b.top - gap - h < 0 : b.top - gap - h < 0;
    const centre = b.left + b.width / 2;
    const left = Math.max(8, Math.min(centre - w / 2, document.documentElement.clientWidth - w - 8));
    setAt({ left, top: below ? b.bottom + gap : b.top - gap - h, arrow: centre - left, below });
  }, [anchor, side, sideOffset, children]);

  useEffect(() => {
    if (!anchor) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", hide, { capture: true }); window.removeEventListener("keydown", onKey); };
  }, [anchor, hide]);

  if (!anchor) return null;
  return createPortal(
    <div ref={ref} id={id} role="tooltip"
      className="bg-foreground text-background animate-in fade-in-0 zoom-in-95 fixed z-50 w-max max-w-[min(20rem,calc(100vw-1rem))] rounded-md px-3 py-1.5 text-xs text-balance pointer-events-none"
      style={at ? { left: at.left, top: at.top } : { left: 0, top: 0, visibility: "hidden" }}>
      {children}
      <span aria-hidden className="bg-foreground absolute size-2.5 rotate-45 rounded-[2px]" style={{ left: (at?.arrow ?? 0) - 5, [at?.below ? "top" : "bottom"]: -4 }} />
    </div>,
    document.body,
  );
}
