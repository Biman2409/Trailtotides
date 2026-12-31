"use client";

import { useEffect, useState } from "react";
import { onSession } from "@/lib/supabase/session";

/**
 * The signed-in user's id, read in the browser so pages that show it can still be cached
 * as static HTML. undefined while loading or when signed out.
 */
export function useCurrentUserId(): string | undefined {
  const [userId, setUserId] = useState<string | undefined>(undefined);

  useEffect(() => onSession((session) => setUserId(session?.user?.id)), []);

  return userId;
}
