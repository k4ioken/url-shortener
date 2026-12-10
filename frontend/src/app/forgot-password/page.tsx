"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Loader2, MailCheck, ArrowLeft } from "lucide-react";
import { forgotPassword } from "../../lib/api";
import { useDevInbox } from "../../lib/useDevInbox";
import { useToast } from "../../components/Toast";
import styles from "../login/login.module.css";

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const devInbox = useDevInbox(sent);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={`${styles.single} page-enter`}>
      <div className={styles.card}>
        {sent ? (
          <div className={`${styles.success} fade-in`} role="status">
            <MailCheck size={32} color="var(--signal-blue)" aria-hidden="true" />
            <h1 className={styles.title}>Check your email</h1>
            <p className="muted">
              If an account exists for <strong>{email.trim()}</strong>, we&apos;ve sent a link to reset your password.
              It expires in 1 hour.
            </p>
            {devInbox && (
              <p className="muted">
                No email server is set up, so emails go to the <Link href="/dev/mail">dev inbox</Link>.
              </p>
            )}
            <Link href="/login" className="btn-secondary">Back to sign in</Link>
          </div>
        ) : (
          <>
            <span className="eyebrow">Account recovery</span>
            <h1 className={styles.title}>Forgot your password?</h1>
            <p className={styles.subtitle}>Enter your email and we&apos;ll send you a link to reset it.</p>

            <form onSubmit={handleSubmit} className={styles.form} noValidate>
              <div className={styles.field}>
                <label htmlFor="email" className={styles.label}>Email</label>
                <div className={styles.inputWrap}>
                  <Mail size={17} className={styles.icon} aria-hidden="true" />
                  <input id="email" type="email" autoComplete="email" placeholder="you@example.com"
                    className={`input ${styles.input} ${error ? styles.invalid : ""}`}
                    value={email} aria-invalid={!!error} aria-describedby={error ? "email-error" : undefined}
                    onChange={(e) => { setEmail(e.target.value); setError(""); }} />
                </div>
                {error && <span id="email-error" className={`${styles.fieldError} fade-in`}>{error}</span>}
              </div>
              <button type="submit" className={`btn-primary ${styles.submit}`} disabled={submitting}>
                {submitting && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
                {submitting ? "Sending" : "Send reset link"}
              </button>
            </form>

            <p className={styles.switch}>
              <Link href="/login" className={styles.linkBtn}>
                <ArrowLeft size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> Back to sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
