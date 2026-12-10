"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { getOverview, type AnalyticsRange, type OverviewData } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useToast } from "../Toast";
import RangeTabs from "./RangeTabs";
import TimeSeriesChart from "./TimeSeriesChart";
import BreakdownCard from "./BreakdownCard";
import { nf, relativeTime, Delta } from "./format";
import styles from "./Analytics.module.css";
import page from "./AnalyticsView.module.css";

const WorldMap = dynamic(() => import("./WorldMap"), {
  ssr: false,
  loading: () => <span className="skeleton" style={{ width: "100%", aspectRatio: "2 / 1", borderRadius: 12 }} />,
});

const REFRESH_MS = 30_000;

/** Account-wide analytics: every (non-deleted) link combined. */
export default function OverviewView() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading: authLoading } = useAuth();

  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [data, setData] = useState<OverviewData | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getOverview(range)
      .then((res) => {
        if (cancelled) return;
        setData(res.data);
        setFailed(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setFailed(true);
        toast.error(err instanceof Error ? err.message : "Couldn't load analytics");
      });
    return () => {
      cancelled = true;
    };
  }, [range, userId, reloadKey, toast]);

  useEffect(() => {
    if (!data) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setReloadKey((k) => k + 1);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [data]);

  const fetching = data !== null && data.range !== range;

  if (!data && failed) {
    return (
      <div className={page.wrap}>
        <Link href="/#analytics" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> All links</Link>
        <div className={page.problem} role="alert">
          <h1 className={page.title}>Couldn&apos;t load analytics</h1>
          <p className="muted">Something went wrong while loading this page.</p>
          <button className="btn-secondary" onClick={() => { setFailed(false); setReloadKey((k) => k + 1); }}>
            <RefreshCw size={16} aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (authLoading || !user || !data) {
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

  const topReferrer = data.referrers.find((r) => r.name !== "Direct / unknown") ?? data.referrers[0];
  const topCountry = data.countries[0];

  return (
    <main className={`${page.wrap} page-enter`}>
      <Link href="/#analytics" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> All links</Link>

      <header className={page.head}>
        <div className={page.headText}>
          <span className="eyebrow">Account analytics</span>
          <h1 className={page.title}>All links</h1>
          <p className="muted">
            {nf.format(data.linkCount)} link{data.linkCount === 1 ? "" : "s"} combined · last click {relativeTime(data.lastClick).toLowerCase()}
          </p>
        </div>
        <div className={page.headActions}>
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
            <span className={styles.statSub}>across {nf.format(data.linkCount)} links</span>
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
          <BreakdownCard
            title="Top links"
            items={data.topLinks.map((l) => ({
              name: `/${l.shortCode}`,
              count: l.count,
              href: `/analytics/${encodeURIComponent(l.shortCode)}`,
              title: l.originalUrl,
            }))}
            emptyText="No clicks in this range."
          />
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
    </main>
  );
}
