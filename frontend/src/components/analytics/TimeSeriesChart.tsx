"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./Analytics.module.css";

type Point = { t: string; clicks: number };

const H = 260;
const M = { l: 38, r: 12, t: 14, b: 28 };

// Smallest "nice" axis maximum that is divisible into 4 whole-number steps.
function niceMax(max: number) {
  const step = Math.max(1, Math.ceil(max / 4));
  const pow = 10 ** Math.floor(Math.log10(step));
  const n = step / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow * 4;
}

function formatTick(iso: string, bucket: "hour" | "day") {
  const d = new Date(iso);
  return bucket === "hour"
    ? d.toLocaleTimeString([], { hour: "numeric" })
    : d.toLocaleDateString([], { month: "short", day: "numeric", timeZone: "UTC" });
}

function formatFull(iso: string, bucket: "hour" | "day") {
  const d = new Date(iso);
  return bucket === "hour"
    ? d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric" })
    : d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export default function TimeSeriesChart({ points, bucket }: { points: Point[]; bucket: "hour" | "day" }) {
  const gradId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geometry = useMemo(() => {
    const innerW = width - M.l - M.r;
    const innerH = H - M.t - M.b;
    const n = points.length;
    const max = niceMax(Math.max(0, ...points.map((p) => p.clicks)));
    const x = (i: number) => M.l + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
    const y = (v: number) => M.t + innerH - (v / max) * innerH;
    const coords = points.map((p, i) => [x(i), y(p.clicks)] as const);
    const line = coords.map(([cx, cy], i) => `${i === 0 ? "M" : "L"}${cx.toFixed(1)},${cy.toFixed(1)}`).join(" ");
    const area = n > 1 ? `${line} L${x(n - 1).toFixed(1)},${M.t + innerH} L${x(0).toFixed(1)},${M.t + innerH} Z` : "";
    const tickCount = Math.min(n, width < 480 ? 4 : 7);
    const ticks = Array.from({ length: tickCount }, (_, k) => (tickCount === 1 ? 0 : Math.round((k / (tickCount - 1)) * (n - 1))));
    return { innerW, innerH, n, max, x, y, coords, line, area, ticks: [...new Set(ticks)] };
  }, [points, width]);

  const total = points.reduce((s, p) => s + p.clicks, 0);
  const active = hover !== null ? points[hover] : null;

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = geometry.n <= 1 ? 0 : Math.round((px / rect.width) * (geometry.n - 1));
    setHover(Math.min(geometry.n - 1, Math.max(0, i)));
  };

  if (points.length === 0) return <p className={styles.empty}>No data for this range.</p>;

  return (
    <div ref={wrapRef} className={styles.chartWrap}>
      <svg
        className={styles.chartSvg}
        width={width}
        height={H}
        viewBox={`0 0 ${width} ${H}`}
        role="img"
        aria-label={`Clicks over time: ${total} clicks across ${points.length} ${bucket === "hour" ? "hours" : "days"}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--signal-purple)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--signal-purple)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((i) => {
          const v = (geometry.max / 4) * i;
          const gy = geometry.y(v);
          return (
            <g key={i}>
              <line className={styles.gridLine} x1={M.l} x2={width - M.r} y1={gy} y2={gy} />
              <text className={styles.axisText} x={M.l - 8} y={gy + 3.5} textAnchor="end">{v}</text>
            </g>
          );
        })}

        {geometry.ticks.map((i) => (
          <text key={i} className={styles.axisText} x={geometry.x(i)} y={H - 8}
            textAnchor={i === 0 && geometry.n > 1 ? "start" : i === geometry.n - 1 && geometry.n > 1 ? "end" : "middle"}>
            {formatTick(points[i].t, bucket)}
          </text>
        ))}

        {geometry.area && <path d={geometry.area} fill={`url(#${gradId})`} />}
        {geometry.n > 1 && (
          <path d={geometry.line} fill="none" stroke="var(--signal-purple)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {geometry.n === 1 && <circle cx={geometry.coords[0][0]} cy={geometry.coords[0][1]} r="4" fill="var(--signal-purple)" />}

        {hover !== null && (
          <g>
            <line className={styles.cursorLine} x1={geometry.coords[hover][0]} x2={geometry.coords[hover][0]} y1={M.t} y2={M.t + geometry.innerH} />
            <circle cx={geometry.coords[hover][0]} cy={geometry.coords[hover][1]} r="5" fill="var(--ink-raised)" stroke="var(--signal-purple)" strokeWidth="2" />
          </g>
        )}

        <rect x={M.l} y={M.t} width={geometry.innerW} height={geometry.innerH} fill="transparent"
          onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
      </svg>

      {active && hover !== null && (
        <div className={styles.chartTip} style={{ left: Math.min(Math.max(geometry.coords[hover][0], 60), width - 60), top: geometry.coords[hover][1] }}>
          <strong>{active.clicks} {active.clicks === 1 ? "click" : "clicks"}</strong>
          {formatFull(active.t, bucket)}
        </div>
      )}
    </div>
  );
}
