"use client";

import { useState, useEffect } from "react";
import { loginHref } from "@/lib/loginHref";
import { rememberForSignIn } from "@/lib/afterSignIn";
import { CheckCircle2 } from "lucide-react";
import { useTripLog } from "@/contexts/TripLogContext";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

interface Props {
  slug: string;
  className?: string;
}

export default function CheckInButton({ slug, className = "" }: Props) {
  const { isDone, markDone, unmark } = useTripLog();
  const done = isDone(slug);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => setLoggedIn(!!session?.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => setLoggedIn(!!session?.user));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (loggedIn === false) {
      toast.error("Log in to add this to your adventure log.", {
        description: "We'll mark this one as soon as you're in.",
        action: { label: "Log in", onClick: () => { rememberForSignIn({ kind: "done", slug }); router.push(loginHref()); } },
      });
      return;
    }
    if (!(await (done ? unmark(slug) : markDone(slug)))) {
      toast.error("Your log didn't update. Please try again.");
    } else if (done) {
      toast("Taken out of your log");
    } else {
      toast.success("Done and dusted. It's in your log.");
      // XP is awarded by TripLogContext (trip_log action) — no duplicate call needed
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={handleToggle}
          aria-label={done ? "Remove from completed" : "Mark as done"}
          className={`active:scale-95 ${className}`}
          style={done
            ? { background: "rgba(74,222,128,0.18)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.35)", boxShadow: "0 0 10px rgba(74,222,128,0.15)" }
            : { background: "rgba(0,0,0,0.45)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.15)" }
          }
        >
          <CheckCircle2 className={`w-4 h-4 ${done ? "fill-[#4ade80]/20" : ""}`} aria-hidden />
          {/* Named in words: a bare tick doesn't say what it records */}
          <span>{done ? "Done" : "Done it?"}</span>
        </button>
      </TooltipTrigger>
      {/* Below, like the other hero buttons: above would sit behind the navbar */}
      <TooltipContent side="bottom" sideOffset={6}>{done ? "Completed" : "Mark as done"}</TooltipContent>
    </Tooltip>
  );
}
