"use client";

import type { AnalyticsRange } from "../../lib/api";
import styles from "./Analytics.module.css";

const RANGES: { value: AnalyticsRange; label: string; title: string }[] = [
  { value: "24h", label: "24h", title: "Last 24 hours" },
  { value: "7d", label: "7d", title: "Last 7 days" },
  { value: "30d", label: "30d", title: "Last 30 days" },
  { value: "90d", label: "90d", title: "Last 90 days" },
  { value: "all", label: "All", title: "Since the link was created" },
];

export default function RangeTabs({ value, onChange }: { value: AnalyticsRange; onChange: (r: AnalyticsRange) => void }) {
  return (
    <div className={styles.tabs} role="radiogroup" aria-label="Time range">
      {RANGES.map((r) => (
        <button
          key={r.value}
          role="radio"
          aria-checked={value === r.value}
          title={r.title}
          className={`${styles.tab} ${value === r.value ? styles.tabActive : ""}`}
          onClick={() => onChange(r.value)}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}
