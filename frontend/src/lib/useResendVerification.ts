"use client";

import { useEffect, useState } from "react";
import { ApiError, getCurrentUser, resendVerification } from "./api";
import { useAuth } from "./auth";
import { useToast } from "../components/Toast";

/**
 * Resend-confirmation state shared by the dashboard banner and settings.
 * Tracks the server's cooldown and picks up a confirmation made in another tab
 * (the link usually opens in a new one) when this window regains focus.
 */
export function useResendVerification() {
  const toast = useToast();
  const { user, setUser } = useAuth();
  const [sending, setSending] = useState(false);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(0);

  const unverified = !!user && user.emailVerified === false;

  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) setUntil(0);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);

  useEffect(() => {
    if (!unverified) return;
    const refresh = () => {
      getCurrentUser()
        .then(({ user: fresh }) => {
          if (fresh.emailVerified) {
            setUser(fresh);
            toast.success("Email confirmed");
          }
        })
        .catch(() => {});
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [unverified, setUser, toast]);

  const startCooldown = (seconds: number) => {
    const t = Date.now();
    setNow(t);
    setUntil(t + seconds * 1000);
  };

  const send = async () => {
    if (!user) return;
    setSending(true);
    try {
      const { message } = await resendVerification();
      toast.success(message);
      startCooldown(60);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setUser({ ...user, emailVerified: true });
        toast.success("Your email is already confirmed");
      } else {
        if (err instanceof ApiError && err.retryAfter) startCooldown(err.retryAfter);
        toast.error(err instanceof Error ? err.message : "Failed to send confirmation email");
      }
    } finally {
      setSending(false);
    }
  };

  const cooldown = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  return { unverified, sending, cooldown, send };
}
