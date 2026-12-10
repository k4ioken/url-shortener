import styles from "./Analytics.module.css";

export const nf = new Intl.NumberFormat();

export function relativeTime(iso: string | null) {
  if (!iso) return "No clicks yet";
  const secs = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "Just now";
  const units: [number, string][] = [[60, "minute"], [3600, "hour"], [86400, "day"]];
  let best: [number, string] = [1, "second"];
  for (const u of units) if (secs >= u[0]) best = u;
  const n = Math.floor(secs / best[0]);
  return `${n} ${best[1]}${n === 1 ? "" : "s"} ago`;
}

export function Delta({ current, previous }: { current: number; previous: number | null }) {
  if (previous === null) return null;
  if (previous === 0) {
    return current > 0 ? <span className={`${styles.statSub} ${styles.up}`}>New activity</span> : <span className={styles.statSub}>No change</span>;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return <span className={styles.statSub}>No change vs previous</span>;
  return (
    <span className={`${styles.statSub} ${pct > 0 ? styles.up : styles.down}`}>
      {pct > 0 ? "▲" : "▼"} {Math.abs(pct)}% vs previous
    </span>
  );
}
