"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck, MailWarning, TriangleAlert } from "lucide-react";
import { updateProfile, changePassword, deleteAccount, getCurrentUser } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useToast } from "../../components/Toast";
import Modal from "../../components/Modal";
import { useResendVerification } from "../../lib/useResendVerification";
import styles from "./settings.module.css";

function EmailStatus({ verified }: { verified: boolean }) {
  const { sending, cooldown, send } = useResendVerification();
  if (verified) {
    return (
      <span className={`${styles.emailStatus} ${styles.verified}`}>
        <MailCheck size={14} aria-hidden="true" /> Confirmed
      </span>
    );
  }
  return (
    <span className={`${styles.emailStatus} ${styles.unverified}`}>
      <MailWarning size={14} aria-hidden="true" /> Not confirmed yet.
      <button type="button" className={styles.linkBtn} onClick={send} disabled={sending || cooldown > 0}>
        {cooldown > 0 ? `Resend in ${cooldown}s` : sending ? "Sending…" : "Resend confirmation email"}
      </button>
    </span>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading, setUser } = useAuth();

  const [nameEdit, setNameEdit] = useState<string | null>(null); // null = untouched
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className={styles.page} aria-busy="true">
        <span className="skeleton" style={{ width: "12rem", height: "2.5rem" }} />
        <span className="skeleton" style={{ width: "100%", height: "11rem", borderRadius: 16 }} />
        <span className="skeleton" style={{ width: "100%", height: "14rem", borderRadius: 16 }} />
      </div>
    );
  }

  const name = nameEdit ?? user.name ?? "";
  const hasPassword = user.hasPassword !== false;
  const nameChanged = name.trim() !== (user.name ?? "");

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await updateProfile(name.trim());
      setUser({ ...user, ...data.user });
      setNameEdit(null);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) {
      setPwError("Use at least 8 characters");
      return;
    }
    if (hasPassword && !currentPw) {
      setPwError("Enter your current password");
      return;
    }
    setPwError("");
    setSavingPw(true);
    try {
      await changePassword(hasPassword ? currentPw : undefined, newPw);
      setCurrentPw("");
      setNewPw("");
      toast.success(hasPassword ? "Password changed" : "Password set");
      const fresh = await getCurrentUser().catch(() => null);
      if (fresh) setUser(fresh.user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setSavingPw(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteAccount(hasPassword ? deletePw : undefined);
      toast.success("Your account was deleted");
      setUser(null);
      router.replace("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete account");
      setDeleting(false);
    }
  };

  const canDelete = hasPassword ? deletePw.length > 0 : deleteText === "DELETE";

  return (
    <main className={`${styles.page} page-enter`}>
      <header>
        <span className="eyebrow">Account</span>
        <h1 className={styles.title}>Settings</h1>
      </header>

      <section className={`card ${styles.section}`} aria-labelledby="profile-h">
        <h2 id="profile-h" className={styles.h2}>Profile</h2>
        <form onSubmit={saveProfile} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>Email</label>
            <input id="email" className="input" value={user.email} readOnly disabled />
            <EmailStatus verified={user.emailVerified !== false} />
          </div>
          <div className={styles.field}>
            <label htmlFor="name" className={styles.label}>Name</label>
            <input id="name" className="input" maxLength={100} autoComplete="name"
              placeholder="Your name" value={name} onChange={(e) => setNameEdit(e.target.value)} />
          </div>
          <div className={styles.actions}>
            <button type="submit" className="btn-primary" disabled={savingProfile || !nameChanged}>
              {savingProfile && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
              Save changes
            </button>
          </div>
        </form>
      </section>

      <section className={`card ${styles.section}`} aria-labelledby="pw-h">
        <h2 id="pw-h" className={styles.h2}>{hasPassword ? "Password" : "Set a password"}</h2>
        {!hasPassword && (
          <p className="muted">You signed up with Google. Add a password to also sign in with your email.</p>
        )}
        <form onSubmit={savePassword} className={styles.form} noValidate>
          {hasPassword && (
            <div className={styles.field}>
              <label htmlFor="current-pw" className={styles.label}>Current password</label>
              <input id="current-pw" type="password" className="input" autoComplete="current-password"
                maxLength={72} value={currentPw} onChange={(e) => { setCurrentPw(e.target.value); setPwError(""); }} />
            </div>
          )}
          <div className={styles.field}>
            <label htmlFor="new-pw" className={styles.label}>New password</label>
            <input id="new-pw" type="password" className="input" autoComplete="new-password"
              maxLength={72} placeholder="At least 8 characters" value={newPw}
              aria-invalid={!!pwError} aria-describedby={pwError ? "pw-error" : undefined}
              onChange={(e) => { setNewPw(e.target.value); setPwError(""); }} />
            {pwError && <span id="pw-error" className={`${styles.fieldError} fade-in`}>{pwError}</span>}
          </div>
          <div className={styles.actions}>
            <button type="submit" className="btn-primary" disabled={savingPw || !newPw}>
              {savingPw && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
              {hasPassword ? "Change password" : "Set password"}
            </button>
          </div>
        </form>
      </section>

      <section className={`card ${styles.section} ${styles.danger}`} aria-labelledby="danger-h">
        <h2 id="danger-h" className={styles.h2}>Delete account</h2>
        <p className="muted">
          Permanently deletes your account, all of your short links and their click history. Your short links
          will stop working immediately. This can&apos;t be undone.
        </p>
        <div className={styles.actions}>
          <button className="btn-secondary btn-danger btn-danger-solid" onClick={() => setShowDelete(true)}>
            Delete my account
          </button>
        </div>
      </section>

      {showDelete && (
        <Modal
          role="alertdialog"
          labelledBy="del-title"
          describedBy="del-desc"
          dismissable={!deleting}
          className={styles.modal}
          onClose={() => { setShowDelete(false); setDeletePw(""); setDeleteText(""); }}
        >
          {({ close }) => (
            <>
              <TriangleAlert size={28} color="var(--rose)" aria-hidden="true" />
              <h3 id="del-title" className={styles.modalTitle}>Delete your account?</h3>
              <p id="del-desc" className="muted" style={{ marginBottom: "1.25rem", fontSize: "0.9rem" }}>
                All of your links and analytics will be permanently removed.
                {hasPassword ? " Enter your password to confirm." : " Type DELETE to confirm."}
              </p>
              <div className={styles.field}>
                <label htmlFor="confirm-input" className={styles.label}>
                  {hasPassword ? "Password" : "Type DELETE"}
                </label>
                {hasPassword ? (
                  <input id="confirm-input" data-autofocus type="password" className="input" maxLength={72}
                    autoComplete="current-password" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} />
                ) : (
                  <input id="confirm-input" data-autofocus className="input" autoComplete="off"
                    value={deleteText} onChange={(e) => setDeleteText(e.target.value)} />
                )}
              </div>
              <div className={styles.modalActions}>
                <button className="btn-secondary" onClick={close} disabled={deleting}>Cancel</button>
                <button className="btn-secondary btn-danger btn-danger-solid" onClick={confirmDelete}
                  disabled={!canDelete || deleting}>
                  {deleting && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
                  {deleting ? "Deleting" : "Delete account"}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </main>
  );
}
