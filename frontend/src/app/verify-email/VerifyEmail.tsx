"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck, MailX } from "lucide-react";
import { verifyEmail } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useResendVerification } from "../../lib/useResendVerification";
import StatusPage from "../../components/StatusPage";

type Result = { token: string; ok: boolean };

const TOKEN_RE = /^[a-f0-9]{64}$/;

export default function VerifyEmail({ token }: { token: string }) {
  const { user, loading, setUser } = useAuth();
  const { unverified, sending, cooldown, send } = useResendVerification();
  const [result, setResult] = useState<Result | null>(null);
  const valid = TOKEN_RE.test(token);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    verifyEmail(token)
      .then(({ user: verified }) => {
        if (cancelled) return;
        setResult({ token, ok: true });
        // Only update the session if this browser is signed in as the same account.
        setUser((current) => (current && current.id === verified.id ? { ...current, emailVerified: true } : current));
      })
      .catch(() => {
        if (!cancelled) setResult({ token, ok: false });
      });
    return () => {
      cancelled = true;
    };
  }, [token, valid, setUser]);

  const status = !valid ? "failed" : result?.token !== token ? "pending" : result.ok ? "done" : "failed";

  if (status === "pending") {
    return (
      <StatusPage icon={<Loader2 size={28} className="spin" />} eyebrow="One moment" title="Confirming your email" actions={null}>
        This only takes a second.
      </StatusPage>
    );
  }

  if (status === "done") {
    return (
      <StatusPage
        icon={<MailCheck size={28} />}
        eyebrow="Email confirmed"
        title="You're all set"
        actions={
          user ? (
            <Link href="/" className="btn-primary">Start creating links</Link>
          ) : (
            <Link href="/login" className="btn-primary">Sign in</Link>
          )
        }
      >
        Your email address is confirmed. You can now create and edit short links.
      </StatusPage>
    );
  }

  return (
    <StatusPage
      icon={<MailX size={28} />}
      eyebrow="Link not valid"
      title="This link has expired"
      actions={
        unverified ? (
          <button type="button" className="btn-primary" onClick={send} disabled={sending || cooldown > 0}>
            {sending && <Loader2 size={16} className="spin" aria-hidden="true" />}
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Send a new link"}
          </button>
        ) : user || loading ? (
          <Link href="/" className="btn-primary">Go to dashboard</Link>
        ) : (
          <Link href="/login" className="btn-primary">Sign in to get a new link</Link>
        )
      }
    >
      Confirmation links work for 24 hours, and only the most recent one is valid.
      {unverified ? " Send yourself a fresh one below." : ""}
    </StatusPage>
  );
}
