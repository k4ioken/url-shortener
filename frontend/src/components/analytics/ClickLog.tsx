"use client";

import { useEffect, useState } from "react";
import { Download, ChevronLeft, ChevronRight } from "lucide-react";
import { clicksCsvUrl, getClicks, type ClickLogData } from "../../lib/api";
import { useToast } from "../Toast";
import Tooltip from "../Tooltip";
import styles from "./Analytics.module.css";

const PAGE_SIZE = 15;

export default function ClickLog({ shortCode, refreshKey }: { shortCode: string; refreshKey: number }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ClickLogData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getClicks(shortCode, page, PAGE_SIZE);
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "Couldn't load the click log");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shortCode, page, refreshKey, toast]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Click log</h2>
        <Tooltip content="Download every click as a CSV file (up to 50,000 rows)">
          <a href={clicksCsvUrl(shortCode)} download className="btn-secondary btn-sm">
            <Download size={14} aria-hidden="true" /> Export CSV
          </a>
        </Tooltip>
      </div>

      {loading && !data ? (
        <div aria-busy="true" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className="skeleton" style={{ height: "1.4rem" }} />)}
        </div>
      ) : !data || data.total === 0 ? (
        <p className={styles.empty}>No clicks recorded yet. Share your short link and they&apos;ll appear here.</p>
      ) : (
        <>
          <div className={styles.scroll}>
            <table className={styles.logTable}>
              <thead>
                <tr>
                  <th>TIME</th>
                  <th>COUNTRY</th>
                  <th>IP</th>
                  <th>BROWSER</th>
                  <th>OS</th>
                  <th>DEVICE</th>
                  <th>SOURCE</th>
                </tr>
              </thead>
              <tbody>
                {data.clicks.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Time" style={{ fontFamily: "var(--font-mono)" }}>
                      {new Date(c.clickedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td data-label="Country">
                      {c.country ? (
                        <span><span className={styles.code}>{c.country.code}</span> {c.country.name}</span>
                      ) : (
                        <span className={styles.muted}>Unknown</span>
                      )}
                    </td>
                    <td data-label="IP" style={{ fontFamily: "var(--font-mono)" }}>{c.ip ?? "-"}</td>
                    <td data-label="Browser">{c.browser}</td>
                    <td data-label="OS">{c.os}</td>
                    <td data-label="Device">{c.device}</td>
                    <td data-label="Source">{c.referrer ?? <span className={styles.muted}>Direct</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.pager}>
            <span>
              {((page - 1) * data.pageSize + 1).toLocaleString()}–{Math.min(page * data.pageSize, data.total).toLocaleString()} of {data.total.toLocaleString()}
            </span>
            <div className={styles.pagerBtns}>
              <button className="btn-secondary btn-sm btn-icon" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page">
                <ChevronLeft size={16} />
              </button>
              <span style={{ alignSelf: "center" }}>Page {page} / {totalPages}</span>
              <button className="btn-secondary btn-sm btn-icon" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages} aria-label="Next page">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
