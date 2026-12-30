"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { takeFlash } from "@/lib/flash";
import { fieldProblem } from "@/lib/messages";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const isField = (t: EventTarget | null): t is Field =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

/**
 * Messages that belong to no single page: a welcome after logging in, losing and finding the
 * connection, and our own words in place of the browser's "Please fill out this field".
 */
export default function SiteMessages() {
  useEffect(() => {
    const flash = takeFlash();
    if (flash) toast.success(flash);

    const offline = () => toast.warning("No signal. You've gone off the grid.", {
      id: "connection", duration: Infinity, description: "You can keep reading, but nothing will save until you're back.",
    });
    const online = () => toast.success("Back in range. Carry on.", { id: "connection", duration: 3000, description: undefined });

    // Fields don't bubble these two, so they're caught on the way down
    const invalid = (e: Event) => {
      if (!isField(e.target)) return;
      e.target.setCustomValidity(""); // our earlier message would otherwise count as the problem
      e.target.setCustomValidity(fieldProblem(e.target));
    };
    // A field with a message set can't be sent, so it goes as soon as they change anything
    const changed = (e: Event) => { if (isField(e.target) && e.target.validity.customError) e.target.setCustomValidity(""); };

    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    document.addEventListener("invalid", invalid, true);
    document.addEventListener("input", changed, true);
    document.addEventListener("change", changed, true);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      document.removeEventListener("invalid", invalid, true);
      document.removeEventListener("input", changed, true);
      document.removeEventListener("change", changed, true);
    };
  }, []);
  return null;
}
