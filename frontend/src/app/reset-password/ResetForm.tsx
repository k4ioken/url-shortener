"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Eye, EyeOff, Loader2, LinkIcon } from "lucide-react";
import { resetPassword } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useToast } from "../../components/Toast";
import styles from "../login/login.module.css";

export default function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const toast = useToast();
  const { setUser } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  if (!token) {
    return (
      <main className={`${styles.single} page-enter`}>
        <div className={styles.card}>
          <div className={styles.success}>
            <LinkIcon size={32} color="var(--signal-purple)" aria-hidden="true" />
            <h1 className={styles.title}>Invalid reset link</h1>
            <p className="muted">This link is missing its token. Request a new one to continue.</p>
            <Link href="/forgot-password" className="btn-primary">Request a new link</Link>
          </div>
        </div>
      </main>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (password.length < 8) next.password = "Use at least 8 characters";
    if (confirm !== password) next.confirm = "Passwords don't match";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const data = await resetPassword(token, password);
      toast.success("Password updated. You're signed in.");
      setUser(data.user);
      router.replace("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={`${styles.single} page-enter`}>
      <div className={styles.card}>
        <span className="eyebrow">Account recovery</span>
        <h1 className={styles.title}>Choose a new password</h1>
        <p className={styles.subtitle}>Pick something at least 8 characters long.</p>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>New password</label>
            <div className={styles.inputWrap}>
              <Lock size={17} className={styles.icon} aria-hidden="true" />
              <input id="password" type={show ? "text" : "password"} maxLength={72} autoComplete="new-password"
                className={`input ${styles.input} ${styles.inputPw} ${errors.password ? styles.invalid : ""}`}
                value={password} aria-invalid={!!errors.password}
                onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: undefined }); }} />
              <span className={styles.toggleWrap}>
                <button type="button" className={styles.toggle} onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </div>
            {errors.password && <span className={`${styles.fieldError} fade-in`}>{errors.password}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="confirm" className={styles.label}>Confirm password</label>
            <div className={styles.inputWrap}>
              <Lock size={17} className={styles.icon} aria-hidden="true" />
              <input id="confirm" type={show ? "text" : "password"} maxLength={72} autoComplete="new-password"
                className={`input ${styles.input} ${errors.confirm ? styles.invalid : ""}`}
                value={confirm} aria-invalid={!!errors.confirm}
                onChange={(e) => { setConfirm(e.target.value); setErrors({ ...errors, confirm: undefined }); }} />
            </div>
            {errors.confirm && <span className={`${styles.fieldError} fade-in`}>{errors.confirm}</span>}
          </div>

          <button type="submit" className={`btn-primary ${styles.submit}`} disabled={submitting}>
            {submitting && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
            {submitting ? "Updating" : "Update password"}
          </button>
        </form>
      </div>
    </main>
  );
}
