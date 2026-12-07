"use client";

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import countries from "i18n-iso-countries";
import topology from "world-atlas/countries-110m.json";
import styles from "./Analytics.module.css";

type Props = { data: { code: string; name: string; count: number }[] };

const W = 960;
const H = 480;
const PAD = 6;

type CountryFeature = Feature<Geometry, { name: string }> & { id?: string | number };

// Built once: paths never change, only the fill colors do.
const shapes = (() => {
  const topo = topology as unknown as Topology;
  const collection = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  const projection = geoNaturalEarth1().fitExtent(
    [[2, 2], [W - 2, H - 2]],
    { type: "Sphere" }
  );
  const path = geoPath(projection);
  const kept = (collection.features as CountryFeature[]).filter((f) => String(f.id) !== "010"); // Antarctica: wastes space, never has clicks

  // Crop the viewBox to what is actually drawn so there is no dead space below the map
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const f of kept) {
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    if (Number.isFinite(x0)) {
      minX = Math.min(minX, x0); minY = Math.min(minY, y0);
      maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1);
    }
  }
  const box = { x: minX - PAD, y: minY - PAD, w: maxX - minX + PAD * 2, h: maxY - minY + PAD * 2 };

  return {
    box,
    items: kept.map((f) => ({ id: String(f.id).padStart(3, "0"), name: f.properties.name, d: path(f) ?? "" })),
  };
})();

export default function WorldMap({ data }: Props) {
  const [tip, setTip] = useState<{ x: number; y: number; name: string; count: number } | null>(null);

  const { byNumeric, max } = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const c of data) {
      const numeric = countries.alpha2ToNumeric(c.code);
      if (numeric) map.set(String(numeric).padStart(3, "0"), { name: c.name, count: c.count });
    }
    return { byNumeric: map, max: Math.max(1, ...data.map((c) => c.count)) };
  }, [data]);

  return (
    <div className={styles.mapWrap}>
      <svg className={styles.map} viewBox={`${shapes.box.x} ${shapes.box.y} ${shapes.box.w} ${shapes.box.h}`} role="img"
        aria-label={`World map of clicks by country. ${data.length} ${data.length === 1 ? "country" : "countries"} with clicks.`}>
        {shapes.items.map((s) => {
          const hit = byNumeric.get(s.id);
          return (
            <path
              key={s.id + s.name}
              d={s.d}
              className={`${styles.country} ${hit ? styles.countryHit : ""}`}
              style={hit ? { fill: `color-mix(in srgb, var(--signal-purple) ${Math.round(28 + (hit.count / max) * 72)}%, transparent)` } : undefined}
              onMouseMove={(e) => {
                const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                setTip({ x: e.clientX - box.left, y: e.clientY - box.top, name: hit?.name ?? s.name, count: hit?.count ?? 0 });
              }}
              onMouseLeave={() => setTip(null)}
            />
          );
        })}
      </svg>

      {tip && (
        <div className={styles.mapTip} style={{ left: tip.x, top: tip.y }}>
          <strong>{tip.name}</strong> · {tip.count.toLocaleString()} {tip.count === 1 ? "click" : "clicks"}
        </div>
      )}

      <div className={styles.legend} aria-hidden="true">
        <span>0</span>
        <span className={styles.legendBar} />
        <span>{max.toLocaleString()} clicks</span>
      </div>
    </div>
  );
}
