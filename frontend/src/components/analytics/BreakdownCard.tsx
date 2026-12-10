import Link from "next/link";
import styles from "./Analytics.module.css";

type Item = { name: string; count: number; code?: string; href?: string; title?: string };

export default function BreakdownCard({
  title,
  items,
  emptyText = "No data in this range.",
  footnote,
}: {
  title: string;
  items: Item[];
  emptyText?: string;
  footnote?: string;
}) {
  const total = items.reduce((n, i) => n + i.count, 0);
  const max = Math.max(1, ...items.map((i) => i.count));

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {total > 0 && <span className={styles.muted}>{total.toLocaleString()} total</span>}
      </div>

      {items.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ul className={styles.bars}>
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <li key={item.name} className={styles.barRow}>
                <span className={styles.barName} title={item.title ?? item.name}>
                  {item.code && <span className={styles.code} aria-hidden="true">{item.code}</span>}
                  {item.href ? <Link href={item.href} className={styles.barLink}>{item.name}</Link> : item.name}
                </span>
                <span className={styles.barValue}>
                  {item.count.toLocaleString()} <span className={styles.muted}>· {pct}%</span>
                </span>
                <span className={styles.barTrack} aria-hidden="true">
                  <span className={styles.barFill} style={{ display: "block", width: `${(item.count / max) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {footnote && <p className={styles.muted} style={{ marginTop: "1rem" }}>{footnote}</p>}
    </section>
  );
}
