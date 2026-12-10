"use client";

import Link from "next/link";
import { Loader2, MailWarning } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useResendVerification } from "../lib/useResendVerification";
import { useDevInbox } from "../lib/useDevInbox";
import styles from "./VerifyBanner.module.css";

export default function VerifyBanner() {
  const { user } = useAuth();
  const { unverified, sending, cooldown, send } = useResendVerification();
  const devInbox = useDevInbox(unverified);
  if (!unverified || !user) return null;

  return (
    <div className={`${styles.banner} fade-up`} role="status">
      <span className={styles.icon} aria-hidden="true"><MailWarning size={18} /></span>
      <div className={styles.text}>
        <strong>Confirm your email to start creating links</strong>
        <span>
          We sent a link to <span className={styles.email}>{user.email}</span>. It expires in 24 hours.
        </span>
        {devInbox && (
          <span className={styles.dev}>
            No email server is set up, so it went to the <Link href="/dev/mail">dev inbox</Link>.
          </span>
        )}
      </div>
      <button type="button" className={`btn-secondary ${styles.action}`} onClick={send} disabled={sending || cooldown > 0}>
        {sending && <Loader2 size={15} className="spin" aria-hidden="true" />}
        {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
      </button>
    </div>
  );
}
