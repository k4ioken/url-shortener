"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./UrlList.module.css";
import controls from "./Controls.module.css";
import { getUrls, deleteUrl, updateUrl, type LinkFilter, type LinkItem, type LinkPage, type LinkSort } from "../lib/api";
import { Link as LinkIcon, RefreshCw, Search, X, Pencil, QrCode, Trash2, BarChart3, SearchX } from "lucide-react";
import { useToast } from "./Toast";
import Tooltip from "./Tooltip";
import Modal from "./Modal";
import Select from "./Select";
import StatusBadge, { relativeFromNow, formatDateTime } from "./StatusBadge";
import EditLinkModal from "./EditLinkModal";
import QrModal from "./QrModal";

const SHORT_BASE = process.env.NEXT_PUBLIC_SHORT_BASE_URL || "http://localhost:5000";
const PAGE_SIZE = 10;
const nf = new Intl.NumberFormat();

const SORTS: { value: LinkSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "clicks", label: "Most clicks" },
  { value: "recent", label: "Recently clicked" },
  { value: "alias", label: "Alias A–Z" },
];

const FILTERS: { value: LinkFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Live" },
  { value: "disabled", label: "Disabled" },
  { value: "expired", label: "Expired" },
];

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
      <span className="skeleton" style={{ height: "2.75rem", borderRadius: 12 }} />
      <div className={styles.tableWrap}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.skeletonRow}>
            <span className="skeleton" style={{ width: "6rem", height: "1rem" }} />
            <span className="skeleton" style={{ flex: 1, height: "1rem" }} />
            <span className="skeleton" style={{ width: "4rem", height: "1rem" }} />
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
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // debounced search
  const [status, setStatus] = useState<LinkFilter>("all");
  const [sort, setSort] = useState<LinkSort>("newest");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  // Results are stored with the request they answer, so "fetching" is derived, not set in effects
  const requestKey = JSON.stringify({ query, status, sort, page, refreshTrigger, reloadKey });
  const [result, setResult] = useState<{ key: string; data: LinkPage } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const [toggling, setToggling] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LinkItem | null>(null);
  const [editing, setEditing] = useState<LinkItem | null>(null);
  const [qrFor, setQrFor] = useState<LinkItem | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    getUrls({ q: query, status, sort, page, pageSize: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        // Deleting the last row of a page: step back instead of showing an empty page
        if (data.data.length === 0 && data.total > 0 && page > 1) {
          setPage(Math.ceil(data.total / PAGE_SIZE));
          return;
        }
        setResult({ key: requestKey, data });
        setFailedKey(null);
      })
      .catch((err) => {
        console.error("Failed to fetch URLs", err);
        if (!cancelled) setFailedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
    // requestKey is derived from exactly these inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const data = result?.data ?? null;
  const fetching = result !== null && result.key !== requestKey && failedKey !== requestKey;
  const filtered = query !== "" || status !== "all";
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const counts = useMemo<Record<LinkFilter, number> | null>(
    () => (data ? { all: data.summary.links, ...data.summary } : null),
    [data]
  );

  const reload = () => setReloadKey((k) => k + 1);

  const patchRow = (item: LinkItem) =>
    setResult((r) => (r ? { ...r, data: { ...r.data, data: r.data.data.map((u) => (u.id === item.id ? item : u)) } } : r));

  const toggle = async (url: LinkItem) => {
    setToggling(url.id);
    // Optimistic: flip the switch now, roll back on failure
    patchRow({ ...url, enabled: !url.enabled, status: url.enabled ? "disabled" : url.expiresAt && new Date(url.expiresAt) <= new Date() ? "expired" : "active" });
    try {
      const res = await updateUrl(url.id, { enabled: !url.enabled });
      patchRow(res.data);
      toast.success(res.data.enabled ? `/${url.shortCode} is live again` : `/${url.shortCode} disabled`);
      reload(); // refresh counts and filtered views
    } catch (err) {
      patchRow(url);
      toast.error(err instanceof Error ? err.message : "Failed to update link");
    } finally {
      setToggling(null);
    }
  };

  // Optimistic: drop the row immediately, put it back if the request fails.
  const confirmDelete = async (url: LinkItem, close: () => void) => {
    const snapshot = result;
    setResult((r) => (r ? { ...r, data: { ...r.data, data: r.data.data.filter((u) => u.id !== url.id) } } : r));
    close();
    try {
      await deleteUrl(url.id);
      toast.success("Link deleted");
      reload();
    } catch (err) {
      setResult(snapshot);
      toast.error(err instanceof Error ? err.message : "Failed to delete link");
    }
  };

  const clearFilters = () => {
    setSearch("");
    setQuery("");
    setStatus("all");
    setPage(1);
  };

  if (!data && failedKey === null) return <ListSkeleton />;

  if (!data) {
    return (
      <div className={styles.emptyState} role="alert">
        <RefreshCw size={24} className={styles.emptyIcon} />
        <h3>Couldn&apos;t load your links</h3>
        <p className="muted" style={{ marginBottom: "1.25rem" }}>Check your connection and try again.</p>
        <button className="btn-secondary btn-sm" onClick={() => { setFailedKey(null); reload(); }}>
          Try again
        </button>
      </div>
    );
  }

  if (data.summary.links === 0) {
    return (
      <div className={`${styles.emptyState} fade-in`} role="status">
        <LinkIcon size={24} className={styles.emptyIcon} />
        <h3>No links yet</h3>
        <p className="muted">Shorten your first URL above and its click telemetry will show up here.</p>
      </div>
    );
  }

  const from = (data.page - 1) * PAGE_SIZE + 1;
  const to = from + data.data.length - 1;

  return (
    <div className={`${styles.container} fade-in`}>
      <div className={styles.headerRow}>
        <div>
          <span className="eyebrow">Telemetry</span>
          <h2 className={styles.heading}>Your links</h2>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{nf.format(data.summary.links)}</span>
            <span className={styles.statLabel}>Links</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{nf.format(data.summary.clicks)}</span>
            <span className={styles.statLabel}>Total pings</span>
          </div>
          <Link href="/analytics" className={`btn-secondary btn-sm ${styles.overviewBtn}`}>
            <BarChart3 size={15} aria-hidden="true" /> Overview
          </Link>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={`input ${styles.search}`}
            placeholder="Search alias or destination"
            aria-label="Search links"
            value={search}
            maxLength={200}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            onKeyDown={(e) => { if (e.key === "Escape" && search) { e.preventDefault(); setSearch(""); setPage(1); } }}
          />
          {search && (
            <button type="button" className={styles.clearBtn} aria-label="Clear search" onClick={() => { setSearch(""); setPage(1); }}>
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className={controls.chips} role="radiogroup" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={status === f.value}
              className={`${controls.chip} ${status === f.value ? controls.chipActive : ""}`}
              onClick={() => { setStatus(f.value); setPage(1); }}
            >
              {f.label} {counts && <span className={controls.count}>{nf.format(counts[f.value])}</span>}
            </button>
          ))}
        </div>
        <Select label="Sort links" prefix="Sort:" value={sort} options={SORTS} onChange={(v) => { setSort(v); setPage(1); }} />
      </div>

      {data.data.length === 0 ? (
        <div className={`${styles.emptyState} fade-in`} role="status">
          <SearchX size={24} className={styles.emptyIcon} />
          <h3>No links match</h3>
          <p className="muted" style={{ marginBottom: "1.25rem" }}>
            {query ? <>Nothing matches &ldquo;{query}&rdquo;{status !== "all" ? " with this status" : ""}.</> : "No links have this status."}
          </p>
          {filtered && <button className="btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>}
        </div>
      ) : (
        <div className={`${styles.tableWrap} ${fetching ? styles.dim : ""}`} aria-busy={fetching}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ROUTE_ID</th>
                <th>DESTINATION</th>
                <th>STATUS</th>
                <th><Tooltip content="Total clicks recorded"><span>PINGS</span></Tooltip></th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((url) => (
                <tr key={url.id} className={url.status !== "active" ? styles.rowMuted : undefined}>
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
                  <td data-label="Status">
                    <div className={styles.statusCell}>
                      <Tooltip content={url.enabled ? "Disable this link" : "Enable this link"}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={url.enabled}
                          aria-label={`/${url.shortCode} enabled`}
                          className={controls.switch}
                          disabled={toggling === url.id}
                          onClick={() => toggle(url)}
                        />
                      </Tooltip>
                      <div className={styles.statusText}>
                        <StatusBadge status={url.status} />
                        {url.expiresAt && url.status !== "disabled" && (
                          <Tooltip content={formatDateTime(url.expiresAt)}>
                            <span className={styles.expiresText} tabIndex={0}>
                              {url.status === "expired" ? "Expired" : "Expires"} {relativeFromNow(url.expiresAt)}
                            </span>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </td>
                  <td data-label="Pings" style={{ fontFamily: "var(--font-mono)" }}>{nf.format(url.clickCount)}</td>
                  <td className={styles.actionsCell}>
                    <div className={styles.actionGroup}>
                      <Tooltip content="View click analytics">
                        <Link href={`/analytics/${encodeURIComponent(url.shortCode)}`} className="btn-secondary btn-sm">Analytics</Link>
                      </Tooltip>
                      <Tooltip content="Edit destination or expiry">
                        <button className="btn-secondary btn-sm btn-icon" aria-label={`Edit /${url.shortCode}`} onClick={() => setEditing(url)}>
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip content="QR code">
                        <button className="btn-secondary btn-sm btn-icon" aria-label={`QR code for /${url.shortCode}`} onClick={() => setQrFor(url)}>
                          <QrCode size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip content="Delete this link">
                        <button className="btn-secondary btn-sm btn-icon btn-danger" aria-label={`Delete /${url.shortCode}`} onClick={() => setPendingDelete(url)}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.total > 0 && (
        <div className={styles.pager}>
          <span className={styles.pagerText} aria-live="polite">
            {from}–{to} of {nf.format(data.total)} {filtered ? "matching" : ""} link{data.total === 1 ? "" : "s"}
          </span>
          {totalPages > 1 && (
            <div className={styles.pagerBtns}>
              <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </button>
              <span className={styles.pagerText}>Page {data.page} of {totalPages}</span>
              <button className="btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Next
              </button>
            </div>
          )}
        </div>
      )}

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
                {pendingDelete.enabled && " To pause it instead, use the switch to disable it."}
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

      {editing && (
        <EditLinkModal
          link={editing}
          onClose={() => setEditing(null)}
          onSaved={(item) => { patchRow(item); reload(); }}
        />
      )}

      {qrFor && (
        <QrModal
          shortCode={qrFor.shortCode}
          shortUrl={`${SHORT_BASE}/${qrFor.shortCode}`}
          inactive={qrFor.status === "disabled" ? "This link is disabled, so the code won't redirect until you enable it." : qrFor.status === "expired" ? "This link has expired, so the code won't redirect." : undefined}
          onClose={() => setQrFor(null)}
        />
      )}
    </div>
  );
}
