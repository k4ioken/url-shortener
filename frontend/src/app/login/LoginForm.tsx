"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GoogleLogin } from "@react-oauth/google";
import { Mail, Lock, User as UserIcon, Eye, EyeOff, Loader2, BarChart3, Zap, ShieldCheck } from "lucide-react";
import { loginUser, loginWithGoogle, registerUser, type User } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useToast } from "../../components/Toast";
import { useTheme } from "../../lib/theme";
import Tooltip from "../../components/Tooltip";
import { GOOGLE_CLIENT_ID } from "../../components/Providers";
import styles from "./login.module.css";

type Mode = "signin" | "signup";
type FieldErrors = { email?: string; password?: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FEATURES = [
  { icon: Zap, title: "Instant short links", text: "Custom aliases or auto-generated codes in one click." },
  { icon: BarChart3, title: "Live click telemetry", text: "See every ping as it arrives, per link." },
  { icon: ShieldCheck, title: "Private by default", text: "Only you can see and manage your links." },
];

function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return { score, label: ["Too short", "Weak", "Okay", "Good", "Strong"][score] };
}

export default function LoginForm({ initialMode = "signin" }: { initialMode?: Mode }) {
  const router = useRouter();
  const toast = useToast();
  const { theme } = useTheme();
  const { user, loading: authLoading, setUser } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";
  const strength = useMemo(() => passwordStrength(password), [password]);

  useEffect(() => {
    if (!authLoading && user) router.replace("/");
  }, [authLoading, user, router]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setErrors({});
  };

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!EMAIL_REGEX.test(email.trim())) next.email = "Enter a valid email address";
    if (isSignup) {
      if (password.length < 8) next.password = "Use at least 8 characters";
    } else if (!password) {
      next.password = "Enter your password";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const finish = (u: User, message: string) => {
    toast.success(message);
    setUser(u);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (isSignup) {
        const data = await registerUser(email, password, name.trim() || undefined);
        finish(data.user, `Account created. Welcome${data.user.name ? `, ${data.user.name}` : ""}!`);
      } else {
        const data = await loginUser(email, password);
        finish(data.user, `Welcome back${data.user.name ? `, ${data.user.name}` : ""}!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential: string | undefined) => {
    if (!credential) return toast.error("Google sign-in failed");
    try {
      const data = await loginWithGoogle(credential);
      finish(data.user, "Signed in with Google");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
    }
  };

  return (
    <main className={styles.page}>
      <aside className={styles.brand}>
        <div className={styles.brandInner}>
          <span className={styles.badge}>
            <span className="live-dot" /> Live routing
          </span>
          <h1 className={styles.headline}>
            Short links,<br />
            <em>clear signals.</em>
          </h1>
          <p className={styles.sub}>Create trackable links and watch every click arrive in real time.</p>
          <ul className={styles.features}>
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className={styles.featureIcon}><Icon size={18} aria-hidden="true" /></span>
                <span>
                  <strong>{title}</strong>
                  <span className={styles.featureText}>{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className={styles.panel}>
        <div className={styles.card}>
          <div className={styles.tabs} role="tablist" aria-label="Authentication mode">
            <button role="tab" aria-selected={!isSignup} type="button"
              className={`${styles.tab} ${!isSignup ? styles.tabActive : ""}`} onClick={() => switchMode("signin")}>
              Sign in
            </button>
            <button role="tab" aria-selected={isSignup} type="button"
              className={`${styles.tab} ${isSignup ? styles.tabActive : ""}`} onClick={() => switchMode("signup")}>
              Create account
            </button>
          </div>

          <h2 key={`t-${mode}`} className={`${styles.title} fade-in`}>{isSignup ? "Start shortening" : "Welcome back"}</h2>
          <p key={`s-${mode}`} className={`${styles.subtitle} fade-in`}>
            {isSignup ? "Create an account to manage your links." : "Sign in to see your links and analytics."}
          </p>

          <form key={mode} onSubmit={handleSubmit} className={`${styles.form} fade-in`} noValidate>
            {isSignup && (
              <div className={styles.field}>
                <label htmlFor="name" className={styles.label}>Name <span>(optional)</span></label>
                <div className={styles.inputWrap}>
                  <UserIcon size={17} className={styles.icon} aria-hidden="true" />
                  <input id="name" className={`input ${styles.input}`} autoComplete="name" maxLength={100}
                    placeholder="Ada Lovelace" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="email" className={styles.label}>Email</label>
              <div className={styles.inputWrap}>
                <Mail size={17} className={styles.icon} aria-hidden="true" />
                <input id="email" type="email" className={`input ${styles.input} ${errors.email ? styles.invalid : ""}`}
                  autoComplete="email" placeholder="you@example.com" value={email}
                  aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined}
                  onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors({ ...errors, email: undefined }); }} />
              </div>
              {errors.email && <span id="email-error" className={`${styles.fieldError} fade-in`}>{errors.email}</span>}
            </div>

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="password" className={styles.label}>Password</label>
                {!isSignup && (
                  <Link href="/forgot-password" className={styles.forgot}>Forgot password?</Link>
                )}
              </div>
              <div className={styles.inputWrap}>
                <Lock size={17} className={styles.icon} aria-hidden="true" />
                <input id="password" type={showPassword ? "text" : "password"} maxLength={72}
                  className={`input ${styles.input} ${styles.inputPw} ${errors.password ? styles.invalid : ""}`}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  placeholder={isSignup ? "At least 8 characters" : "Your password"} value={password}
                  aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined}
                  onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors({ ...errors, password: undefined }); }} />
                <span className={styles.toggleWrap}>
                  <Tooltip content={showPassword ? "Hide password" : "Show password"}>
                    <button type="button" className={styles.toggle} onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}>
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </Tooltip>
                </span>
              </div>
              {errors.password && <span id="password-error" className={`${styles.fieldError} fade-in`}>{errors.password}</span>}
              {/* Always rendered in signup mode so the first keystroke doesn't push the form down */}
              {isSignup && (
                <div className={`${styles.strength} ${password ? "" : styles.strengthIdle}`} aria-live="polite">
                  <div className={styles.meter}>
                    {[1, 2, 3, 4].map((n) => (
                      <span key={n} className={`${styles.seg} ${strength.score >= n ? styles[`s${strength.score}`] : ""}`} />
                    ))}
                  </div>
                  <span className={styles.strengthLabel}>{strength.label}</span>
                </div>
              )}
            </div>

            <button type="submit" className={`btn-primary ${styles.submit}`} disabled={submitting}>
              {submitting && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
              {submitting ? "Please wait" : isSignup ? "Create account" : "Sign in"}
            </button>
          </form>

          {GOOGLE_CLIENT_ID && (
            <>
              <div className={styles.divider}><span>or continue with</span></div>
              <div className={styles.google}>
                <GoogleLogin theme={theme === "dark" ? "filled_black" : "outline"} shape="pill" width="320"
                  onSuccess={(res) => handleGoogle(res.credential)}
                  onError={() => toast.error("Google sign-in failed")} />
              </div>
            </>
          )}

          <p className={styles.switch}>
            {isSignup ? "Already have an account?" : "New to Linkly?"}{" "}
            <button type="button" className={styles.linkBtn} onClick={() => switchMode(isSignup ? "signin" : "signup")}>
              {isSignup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
