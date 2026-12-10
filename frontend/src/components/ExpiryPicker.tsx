"use client";

import styles from "./Controls.module.css";

export type Expiry = { kind: "never" } | { kind: "preset"; days: number } | { kind: "custom"; local: string };

const PRESETS = [1, 7, 30];
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** A Date as the "YYYY-MM-DDTHH:mm" local string a datetime-local input expects. */
export const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** The expiry for an existing link: "never", or its current date in the custom field. */
export const expiryFromIso = (iso: string | null): Expiry =>
  iso ? { kind: "custom", local: toLocalInput(new Date(iso)) } : { kind: "never" };

/** Custom expiry pre-filled one week out (called from a click handler, never during render). */
const defaultCustom = (): Expiry => ({ kind: "custom", local: toLocalInput(new Date(Date.now() + 7 * DAY_MS)) });

/** Resolves to an ISO string, null for "never", or an error message. */
export function resolveExpiry(e: Expiry): { iso: string | null } | { error: string } {
  if (e.kind === "never") return { iso: null };
  if (e.kind === "preset") return { iso: new Date(Date.now() + e.days * DAY_MS).toISOString() };
  if (!e.local) return { error: "Pick a date and time" };
  const date = new Date(e.local); // interpreted in the browser's timezone
  if (Number.isNaN(date.getTime())) return { error: "Pick a valid date and time" };
  if (date.getTime() <= Date.now() + 60_000) return { error: "Pick a time in the future" };
  if (date.getTime() > Date.now() + 5 * 365 * DAY_MS) return { error: "Expiry can be at most 5 years ahead" };
  return { iso: date.toISOString() };
}

export default function ExpiryPicker({
  id,
  value,
  onChange,
  error,
  label,
  classes,
}: {
  id: string;
  value: Expiry;
  onChange: (value: Expiry) => void;
  error?: string;
  /** Rendered just before the preset chips, inside the `lead` slot */
  label?: React.ReactNode;
  /** Layout hooks so a parent grid can place the pieces (lead, date field, message) itself */
  classes?: { root?: string; lead?: string; input?: string; hint?: string; error?: string };
}) {
  const isActive = (kind: Expiry["kind"], days?: number) =>
    value.kind === kind && (kind !== "preset" || (value.kind === "preset" && value.days === days));

  // `next` is a function so time-based defaults are computed on click, not during render
  const chip = (label: string, next: () => Expiry, active: boolean) => (
    <button
      key={label}
      type="button"
      role="radio"
      aria-checked={active}
      className={`${styles.chip} ${active ? styles.chipActive : ""}`}
      onClick={() => onChange(next())}
    >
      {label}
    </button>
  );

  const chips = (
    <div className={`${styles.chips} ${styles.expiryChips}`} role="radiogroup" aria-labelledby={`${id}-label`}>
        {chip("Never", () => ({ kind: "never" }), isActive("never"))}
        {PRESETS.map((d) => chip(d === 1 ? "1 day" : `${d} days`, () => ({ kind: "preset", days: d }), isActive("preset", d)))}
        {chip(
          "Custom",
          () => (value.kind === "custom" ? value : defaultCustom()),
          isActive("custom")
        )}
    </div>
  );

  return (
    <div className={classes?.root ?? styles.expiry}>
      {label || classes?.lead ? <div className={classes?.lead}>{label}{chips}</div> : chips}
      {value.kind === "custom" && (
        <input
          id={`${id}-custom`}
          type="datetime-local"
          className={`input ${styles.expiryCustom} ${classes?.input ?? ""}`}
          aria-label="Expiry date and time"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          value={value.local}
          onChange={(e) => onChange({ kind: "custom", local: e.target.value })}
        />
      )}
      {error ? (
        <span id={`${id}-error`} className={`${styles.error} fade-in ${classes?.error ?? ""}`}>{error}</span>
      ) : (
        // Always present (also for "Never") so switching options doesn't change the height
        <span className={`${styles.hint} ${classes?.hint ?? ""}`}>
          {value.kind === "never"
            ? "The link keeps working until you disable or delete it."
            : "After this the link stops redirecting. Your analytics stay."}
        </span>
      )}
    </div>
  );
}
