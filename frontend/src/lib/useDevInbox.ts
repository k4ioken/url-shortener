"use client";

import { useEffect, useState } from "react";
import { getDevMail } from "./api";

/** Whether the backend is capturing emails in the dev inbox (no SMTP configured, local). */
export function useDevInbox(enabled = true) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getDevMail()
      .then(() => { if (!cancelled) setAvailable(true); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [enabled]);

  return enabled && available;
}
