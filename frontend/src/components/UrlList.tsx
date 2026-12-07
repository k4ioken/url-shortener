"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./UrlList.module.css";
import { getUrls, deleteUrl } from "../lib/api";
import { Link as LinkIcon, RefreshCw } from "lucide-react";
import { useToast } from "./Toast";
import Tooltip from "./Tooltip";
import Modal from "./Modal";

type UrlData = {
  id: number;
  shortCode: string;
  originalUrl: string;
  createdAt: string;
  clickCount: number;
};

const SHORT_BASE = process.env.NEXT_PUBLIC_SHORT_BASE_URL || "http://localhost:5000";

function ListSkeleton() {
  return (
    <div className={styles.container} aria-busy="true" aria-label="Loading your links">
      <div className={styles.headerRow}>
        <div>
          <span className="skeleton" style={{ width: "6rem", height: "0.8rem", marginBottom: "0.75rem" }} />
          <span className="skeleton" style={{ width: "13rem", height: "2.2rem" }} />
        </div>
        <div className={styles.stats}>
          <span className="skeleton" style={{ width: "7rem", height: "3.6rem", borderRadius: 12 }} />
          <span className="skeleton" style={{ width: "7rem", height: "3.6rem", borderRadius: 12 }} />
        </div>
      </div>
      <div className={styles.tableWrap}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.skeletonRow}>
            <span className="skeleton" style={{ width: "6rem", height: "1rem" }} />
            <span className="skeleton" style={{ flex: 1, height: "1rem" }} />
            <span className="skeleton" style={{ width: "2.5rem", height: "1rem" }} />
            <span className="skeleton" style={{ width: "9rem", height: "2.25rem", borderRadius: 10 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function UrlList({ refreshTrigger }: { refreshTrigger: number }) {
  const toast = useToast();
  const [urls, setUrls] = useState<UrlData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<UrlData | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getUrls();
        if (!cancelled) {
          setUrls(data.data);
          setLoadFailed(false);
        }
      } catch (err) {
        console.error("Failed to fetch URLs", err);
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshTrigger, reloadKey]);

  // Optimistic: drop the row immediately, put it back if the request fails.
  const confirmDelete = async (url: UrlData, close: () => void) => {
    const snapshot = urls;
    setUrls((list) => list.filter((u) => u.id !== url.id));
    close();
    try {
      await deleteUrl(url.id);
      toast.success("Link deleted");
    } catch (err) {
      setUrls(snapshot);
      toast.error(err instanceof Error ? err.message : "Failed to delete link");
    }
  };

  if (loading) return <ListSkeleton />;

  if (loadFailed && urls.length === 0) {
    return (
      <div className={styles.emptyState} role="alert">
        <RefreshCw size={24} className={styles.emptyIcon} />
        <h3>Couldn&apos;t load your links</h3>
        <p className="muted" style={{ marginBottom: "1.25rem" }}>Check your connection and try again.</p>
        <button className="btn-secondary btn-sm" onClick={() => { setLoading(true); setReloadKey((k) => k + 1); }}>
          Try again
        </button>
      </div>
    );
  }

  if (urls.length === 0) {
    return (
      <div className={`${styles.emptyState} fade-in`} role="status">
        <LinkIcon size={24} className={styles.emptyIcon} />
        <h3>No links yet</h3>
        <p className="muted">Shorten your first URL above and its click telemetry will show up here.</p>
      </div>
    );
  }

  return (
    <div className={`${styles.container} fade-in`}>
      <div className={styles.headerRow}>
        <div>
          <span className="eyebrow">Telemetry</span>
          <h2 className={styles.heading}>Your links</h2>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{urls.length}</span>
            <span className={styles.statLabel}>Links</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{urls.reduce((n, u) => n + u.clickCount, 0)}</span>
            <span className={styles.statLabel}>Total pings</span>
          </div>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>ROUTE_ID</th>
              <th>DESTINATION</th>
              <th><Tooltip content="Total clicks recorded"><span>PINGS</span></Tooltip></th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {urls.map((url) => (
              <tr key={url.id} className="fade-in">
                <td data-label="Link">
                  <Tooltip content="Open short link in a new tab">
                    <a href={`${SHORT_BASE}/${url.shortCode}`} target="_blank" rel="noreferrer" className={styles.shortLink}>
                      /{url.shortCode}
                    </a>
                  </Tooltip>
                </td>
                <td data-label="Destination">
                  <Tooltip content={url.originalUrl} block side="bottom">
                    <div className={styles.truncate}>{url.originalUrl}</div>
                  </Tooltip>
                </td>
                <td data-label="Pings" style={{ fontFamily: "var(--font-mono)" }}>{url.clickCount}</td>
                <td className={styles.actionsCell}>
                  <div className={styles.actionGroup}>
                    <Tooltip content="View click analytics">
                      <Link href={`/analytics/${encodeURIComponent(url.shortCode)}`} className="btn-secondary btn-sm">Analytics</Link>
                    </Tooltip>
                    <Tooltip content="Delete this link">
                      <button onClick={() => setPendingDelete(url)} className="btn-secondary btn-sm btn-danger">Delete</button>
                    </Tooltip>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pendingDelete && (
        <Modal
          role="alertdialog"
          labelledBy="delete-title"
          describedBy="delete-desc"
          className={styles.confirmModal}
          onClose={() => setPendingDelete(null)}
        >
          {({ close }) => (
            <>
              <span className="eyebrow">Delete link</span>
              <h3 id="delete-title" className={styles.confirmTitle}>Delete /{pendingDelete.shortCode}?</h3>
              <p id="delete-desc" className={`muted ${styles.confirmText}`}>
                This stops the short link from working and removes it from your list. This can&apos;t be undone.
              </p>
              <div className={styles.confirmActions}>
                <button data-autofocus className="btn-secondary" onClick={close}>Cancel</button>
                <button className="btn-secondary btn-danger btn-danger-solid" onClick={() => confirmDelete(pendingDelete, close)}>
                  Delete link
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

    </div>
  );
}
