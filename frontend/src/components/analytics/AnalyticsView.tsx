"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Check, ExternalLink, RefreshCw, QrCode } from "lucide-react";
import { getAnalytics, type AnalyticsData, type AnalyticsRange } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useToast } from "../Toast";
import Tooltip from "../Tooltip";
import QrModal from "../QrModal";
import StatusBadge, { linkStatus, relativeFromNow, formatDateTime } from "../StatusBadge";
import RangeTabs from "./RangeTabs";
import TimeSeriesChart from "./TimeSeriesChart";
import BreakdownCard from "./BreakdownCard";
import ClickLog from "./ClickLog";
import styles from "./Analytics.module.css";
import page from "./AnalyticsView.module.css";
import { nf, relativeTime, Delta } from "./format";

// The map pulls in d3-geo and the country shapes, so load it only when this page is opened.
const WorldMap = dynamic(() => import("./WorldMap"), {
  ssr: false,
  loading: () => <span className="skeleton" style={{ width: "100%", aspectRatio: "2 / 1", borderRadius: 12 }} />,
});

const SHORT_BASE = process.env.NEXT_PUBLIC_SHORT_BASE_URL || "http://localhost:5000";
const REFRESH_MS = 30_000;

export default function AnalyticsView({ shortCode }: { shortCode: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user, loading: authLoading } = useAuth();

  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "notfound" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getAnalytics(shortCode, range)
      .then((res) => {
        if (cancelled) return;
        setData(res.data);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "";
        if (/not found/i.test(message)) setStatus("notfound");
        else setStatus((s) => (s === "ready" ? s : "error"));
        if (!/not found/i.test(message)) toast.error(message || "Couldn't load analytics");
      });
    return () => {
      cancelled = true;
    };
  }, [shortCode, range, userId, reloadKey, toast]);

  // Keep the numbers live while the tab is open and visible.
  useEffect(() => {
    if (status !== "ready") return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setReloadKey((k) => k + 1);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [status]);

  // Dim the old numbers while a different range is loading
  const fetching = data !== null && data.range !== range;

  const shortUrl = `${SHORT_BASE}/${shortCode}`;
  const copy = useCallback(() => {
    navigator.clipboard.writeText(shortUrl).then(
      () => {
        setCopied(true);
        toast.success("Copied to clipboard");
        setTimeout(() => setCopied(false), 2000);
      },
      () => toast.error("Couldn't copy - copy it manually")
    );
  }, [shortUrl, toast]);

  if (authLoading || !user || status === "loading") {
    return (
      <div className={page.wrap} aria-busy="true" aria-label="Loading analytics">
        <span className="skeleton" style={{ width: "7rem", height: "1rem" }} />
        <span className="skeleton" style={{ width: "min(22rem, 80%)", height: "3rem" }} />
        <div className={styles.stats}>
          {[0, 1, 2, 3].map((i) => <span key={i} className="skeleton" style={{ height: "5.5rem", borderRadius: 14 }} />)}
        </div>
        <span className="skeleton" style={{ height: "17rem", borderRadius: 16 }} />
      </div>
    );
  }

  if (status === "notfound" || status === "error" || !data) {
    return (
      <div className={page.wrap}>
        <Link href="/#analytics" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> All links</Link>
        <div className={page.problem} role="alert">
          <h1 className={page.title}>{status === "notfound" ? "Link not found" : "Couldn't load analytics"}</h1>
          <p className="muted">
            {status === "notfound"
              ? "This link doesn't exist, was deleted, or belongs to another account."
              : "Something went wrong while loading this page."}
          </p>
          {status === "error" && (
            <button className="btn-secondary" onClick={() => { setStatus("loading"); setReloadKey((k) => k + 1); }}>
              <RefreshCw size={16} aria-hidden="true" /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const topReferrer = data.referrers.find((r) => r.name !== "Direct / unknown") ?? data.referrers[0];
  const topCountry = data.countries[0];
  const linkState = linkStatus(data.enabled, data.expiresAt);

  return (
    <main className={`${page.wrap} page-enter`}>
      <Link href="/#analytics" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> All links</Link>

      <header className={page.head}>
        <div className={page.headText}>
          <span className="eyebrow">Link analytics</span>
          <div className={page.titleRow}>
            <h1 className={page.title}>/{data.shortCode}</h1>
            <StatusBadge status={linkState} />
          </div>
          {data.expiresAt && linkState !== "disabled" && (
            <p className={page.expiry}>
              {linkState === "expired" ? "Expired" : "Expires"} {relativeFromNow(data.expiresAt)} · {formatDateTime(data.expiresAt)}
            </p>
          )}
          <Tooltip content={data.originalUrl} block side="bottom">
            <a href={data.originalUrl} target="_blank" rel="noreferrer" className={page.dest}>
              {data.originalUrl} <ExternalLink size={13} aria-hidden="true" />
            </a>
          </Tooltip>
        </div>
        <div className={page.headActions}>
          <Tooltip content={copied ? "Copied!" : `Copy ${shortUrl}`}>
            <button className="btn-secondary btn-sm" onClick={copy}>
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} Copy link
            </button>
          </Tooltip>
          <Tooltip content="Show a QR code for this link">
            <button className="btn-secondary btn-sm" onClick={() => setShowQr(true)}>
              <QrCode size={14} aria-hidden="true" /> QR code
            </button>
          </Tooltip>
          <RangeTabs value={range} onChange={setRange} />
        </div>
      </header>

      <div className={fetching ? styles.dim : undefined} style={{ display: "contents" }}>
        <section className={styles.stats} aria-label="Summary">
          <div className={styles.stat}>
            <span className={styles.statLabel}>Clicks</span>
            <span className={styles.statValue}>{nf.format(data.rangeClicks)}</span>
            <Delta current={data.rangeClicks} previous={data.previousClicks} />
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Unique visitors</span>
            <span className={styles.statValue}>{nf.format(data.uniqueVisitors)}</span>
            <span className={styles.statSub}>by IP address</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>All-time clicks</span>
            <span className={styles.statValue}>{nf.format(data.totalClicks)}</span>
            <span className={styles.statSub}>Last: {relativeTime(data.lastClick)}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Top source</span>
            <span className={`${styles.statValue} ${styles.statValueText}`} title={topReferrer?.name}>{topReferrer?.name ?? "-"}</span>
            <span className={styles.statSub}>{topReferrer ? `${nf.format(topReferrer.count)} clicks` : "No clicks in range"}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Top country</span>
            <span className={`${styles.statValue} ${styles.statValueText}`} title={topCountry?.name}>{topCountry?.name ?? "-"}</span>
            <span className={styles.statSub}>{topCountry ? `${nf.format(topCountry.count)} clicks` : "No location data"}</span>
          </div>
        </section>

        <section className={styles.card} aria-label="Clicks over time">
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Clicks over time</h2>
            <span className={styles.muted}>{data.bucket === "hour" ? "Hourly, your local time" : "Daily, UTC"}</span>
          </div>
          <TimeSeriesChart points={data.timeseries} bucket={data.bucket} />
        </section>

        <div className={page.grid}>
          <BreakdownCard title="Top sources" items={data.referrers} />
          <BreakdownCard
            title="Countries"
            items={data.countries.map((c) => ({ name: c.name, count: c.count, code: c.code }))}
            emptyText="No location data yet."
            footnote={data.unknownCountry > 0 ? `${nf.format(data.unknownCountry)} clicks had no resolvable location (local or private IPs).` : undefined}
          />
          <BreakdownCard title="Browsers" items={data.browsers} />
          <BreakdownCard title="Devices" items={data.devices} />
          <BreakdownCard title="Operating systems" items={data.systems} />
        </div>

        <section className={styles.card} aria-label="Click map">
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Where clicks come from</h2>
            <span className={styles.muted}>{data.countries.length} {data.countries.length === 1 ? "country" : "countries"}</span>
          </div>
          <WorldMap data={data.countries} />
        </section>
      </div>

      <ClickLog shortCode={data.shortCode} refreshKey={reloadKey} />

      {showQr && (
        <QrModal
          shortCode={data.shortCode}
          shortUrl={shortUrl}
          inactive={linkState === "disabled" ? "This link is disabled, so the code won't redirect until you enable it." : linkState === "expired" ? "This link has expired, so the code won't redirect." : undefined}
          onClose={() => setShowQr(false)}
        />
      )}
    </main>
  );
}
