import type { LinkStatus } from "../lib/api";
import styles from "./Controls.module.css";

const LABEL: Record<LinkStatus, string> = { active: "Live", disabled: "Disabled", expired: "Expired" };
const CLASS: Record<LinkStatus, string> = {
  active: styles.badgeActive,
  disabled: styles.badgeDisabled,
  expired: styles.badgeExpired,
};

export default function StatusBadge({ status }: { status: LinkStatus }) {
  return <span className={`${styles.badge} ${CLASS[status]}`}>{LABEL[status]}</span>;
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "in 3 days", "2 hours ago": coarse relative time for expiry dates. */
export function relativeFromNow(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 86_400_000],
    ["month", 30 * 86_400_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === "minute") return rtf.format(Math.round(diff / ms), unit);
  }
  return "";
}

/** Absolute local date/time for tooltips. */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Status from raw fields (module-level so components stay pure during render). */
export const linkStatus = (enabled: boolean, expiresAt: string | null): LinkStatus =>
  !enabled ? "disabled" : expiresAt && new Date(expiresAt).getTime() <= Date.now() ? "expired" : "active";
