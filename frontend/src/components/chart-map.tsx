"use client";

import { geoGraticule, geoMercator, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, MultiPolygon } from "geojson";
import { useId, useMemo } from "react";
import region from "@/lib/geo/region.json";
import { useReducedMotion } from "@/lib/hooks";
import type { AirportSummary, AirportType } from "@/lib/types";

type LngLat = [number, number];

export interface MapPoint {
  code: string;
  name?: string;
  type: AirportType;
  lng: number;
  lat: number;
  /** Drawn larger and labelled first (route endpoints). */
  emphasis?: boolean;
  /** Drawn faintly (airports not on the route). */
  dim?: boolean;
  label?: boolean;
}

export interface MapRoute {
  id: string;
  from: LngLat;
  to: LngLat;
  style?: "booked" | "faint";
}

const land = region as unknown as FeatureCollection<MultiPolygon, { name: string; home: number }>;

const JET_PATH =
  "M32 3.5c2.1 0 3 3.6 3 7.4V23l20.6 12.6c1.4.9 1.9 1.9 1.5 3.6L35 33.7V45l1.3.3 3-.1c.9 0 1.2.5 1.2 1.2v3.7c0 .6-.4.9-1 .9H35v1.6l7.1 4.3c.6.4.8.9.8 1.5v1.4L32.9 57.5 32 60.5l-.9-3-10 2.3v-1.4c0-.6.2-1.1.8-1.5l7.1-4.3V51h-4.5c-.6 0-1-.3-1-.9v-3.7c0-.7.3-1.2 1.2-1.2l3 .1L29 45V33.7L6.9 39.2c-.4-1.7.1-2.7 1.5-3.6L29 23V10.9c0-3.8.9-7.4 3-7.4Z";

export function airportPoint(a: AirportSummary, extra?: Partial<MapPoint>): MapPoint {
  return { code: a.code, name: a.name, type: a.type, lng: Number(a.longitude), lat: Number(a.latitude), ...extra };
}

/** Widens a set of points so that very short hops (e.g. Makati to BGC) still show some coastline. */
function frame(points: LngLat[], minSpan: number): LngLat[] {
  if (points.length === 0) return [[116.8, 4.6], [126.8, 20.9]];
  let [minX, minY] = points[0];
  let [maxX, maxY] = points[0];
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const halfX = Math.max((maxX - minX) / 2, minSpan / 2);
  const halfY = Math.max((maxY - minY) / 2, minSpan / 2);
  return [
    [cx - halfX, cy - halfY],
    [cx + halfX, cy + halfY],
  ];
}

const fmtLat = (v: number) => `${Math.abs(v)}°${v >= 0 ? "N" : "S"}`;
const fmtLng = (v: number) => `${Math.abs(v)}°${v >= 0 ? "E" : "W"}`;

/**
 * FLYNX's chart-style map: Natural Earth coastlines drawn like an aeronautical chart,
 * with airports and heliports at their real coordinates and great-circle routes in the accent colour.
 */
export function ChartMap({
  airports = [],
  routes = [],
  track,
  remaining,
  plane,
  planes,
  fit,
  width = 800,
  height = 560,
  minSpan = 1.4,
  animateRoutes = false,
  flyAlong,
  graticuleLabels = true,
  preserveAspectRatio = "xMidYMid meet",
  className,
  label,
}: {
  airports?: MapPoint[];
  routes?: MapRoute[];
  /** The path already flown, as [lng, lat] points. */
  track?: LngLat[];
  /** The path still to fly, drawn dashed. */
  remaining?: LngLat[];
  plane?: { lng: number; lat: number; heading?: number | null } | null;
  /** Several aircraft at once (the operations map), each with an optional label. */
  planes?: { id: string; lng: number; lat: number; heading?: number | null; label?: string }[];
  /** Points the map should frame; defaults to all airports. */
  fit?: LngLat[];
  width?: number;
  height?: number;
  minSpan?: number;
  animateRoutes?: boolean;
  /** Id of a route for the small aircraft to fly along (landing page only). */
  flyAlong?: string;
  graticuleLabels?: boolean;
  /** Use "xMidYMid slice" to fill a box of any shape (the home page hero). */
  preserveAspectRatio?: string;
  className?: string;
  label: string;
}) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion();
  const fitPoints: LngLat[] = fit && fit.length ? fit : airports.map((a) => [a.lng, a.lat]);
  const fitKey = JSON.stringify(fitPoints);

  const base = useMemo(() => {
    const points = JSON.parse(fitKey) as LngLat[];
    const pad = Math.min(width, height) * 0.1;
    const projection = geoMercator()
      .fitExtent(
        [
          [pad, pad],
          [width - pad, height - pad],
        ],
        { type: "MultiPoint", coordinates: frame(points, minSpan) },
      )
      .clipExtent([
        [0, 0],
        [width, height],
      ]);
    const path = geoPath(projection);
    const topLeft = projection.invert?.([0, 0]) ?? [110, 25];
    const bottomRight = projection.invert?.([width, height]) ?? [130, 0];
    const lonSpan = bottomRight[0] - topLeft[0];
    const step = lonSpan > 12 ? 4 : lonSpan > 7 ? 2 : lonSpan > 2.5 ? 1 : 0.5;
    const graticule = path(geoGraticule().step([step, step]).extent([[90, -15], [140, 35]])()) ?? "";
    const meridians: { x: number; text: string }[] = [];
    const parallels: { y: number; text: string }[] = [];
    for (let lon = Math.ceil(topLeft[0] / step) * step; lon <= bottomRight[0]; lon += step) {
      const p = projection([lon, (topLeft[1] + bottomRight[1]) / 2]);
      if (p && p[0] > 30 && p[0] < width - 30) meridians.push({ x: p[0], text: fmtLng(Number(lon.toFixed(1))) });
    }
    for (let lat = Math.ceil(bottomRight[1] / step) * step; lat <= topLeft[1]; lat += step) {
      const p = projection([(topLeft[0] + bottomRight[0]) / 2, lat]);
      if (p && p[1] > 24 && p[1] < height - 12) parallels.push({ y: p[1], text: fmtLat(Number(lat.toFixed(1))) });
    }
    const coast = land.features.map((f: Feature<MultiPolygon, { name: string; home: number }>) => ({
      key: f.properties.name,
      d: path(f) ?? "",
      home: f.properties.home === 1,
    }));
    return { projection, path, graticule, meridians, parallels, coast };
  }, [fitKey, width, height, minSpan]);

  const { projection, path } = base;
  const project = (lng: number, lat: number) => projection([lng, lat]) ?? [-999, -999];

  // Label placement: endpoints first, then other airports where they don't collide.
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const ordered = [...airports].sort((a, b) => Number(Boolean(b.emphasis)) - Number(Boolean(a.emphasis)));
  const labels = new Map<string, { x: number; y: number; anchor: "start" | "end" }>();
  for (const a of ordered) {
    if (a.label === false) continue;
    const [x, y] = project(a.lng, a.lat);
    const w = a.code.length * 8.4 + 6;
    const h = 14;
    const candidates = [
      { x: x + 9, y: y + 4.5, anchor: "start" as const, box: { x: x + 7, y: y - 7, w, h } },
      { x: x - 9, y: y + 4.5, anchor: "end" as const, box: { x: x - 7 - w, y: y - 7, w, h } },
    ];
    const free = candidates.find(
      (c) => !placed.some((p) => c.box.x < p.x + p.w && c.box.x + c.box.w > p.x && c.box.y < p.y + p.h && c.box.y + c.box.h > p.y),
    );
    if (free && free.box.x > 0 && free.box.x + w < width) {
      placed.push(free.box);
      labels.set(a.code, { x: free.x, y: free.y, anchor: free.anchor });
    }
  }

  const animate = animateRoutes && !reducedMotion;
  const planePos = plane ? project(plane.lng, plane.lat) : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio={preserveAspectRatio} className={className} role="img" aria-label={label}>
      <title>{label}</title>
      <defs>
        <clipPath id={`clip-${uid}`}>
          <rect width={width} height={height} />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        <rect width={width} height={height} fill="var(--color-sea)" />
        {/* Coastal tint, like the water vignette along shorelines on a sectional chart */}
        <g fill="none" stroke="var(--color-sea-deep)" strokeWidth={7} strokeLinejoin="round" opacity={0.75}>
          {base.coast.map((c) => (
            <path key={c.key} d={c.d} />
          ))}
        </g>
        <path d={base.graticule} fill="none" stroke="var(--grid)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
        <g strokeLinejoin="round">
          {base.coast.map((c) => (
            <path
              key={c.key}
              d={c.d}
              fill={c.home ? "var(--color-land)" : "var(--color-land-far)"}
              stroke="var(--color-coast)"
              strokeWidth={0.9}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>

        {routes.map((r, i) => {
          const d = path({ type: "LineString", coordinates: [r.from, r.to] }) ?? "";
          const faint = r.style === "faint";
          const draw = animate ? { pathLength: 1, className: "route-draw", style: { animationDelay: `${0.35 + i * 0.16}s` } } : {};
          return (
            <g key={r.id}>
              {!faint && <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth={8} strokeOpacity={0.16} strokeLinecap="round" {...draw} />}
              <path
                id={`${uid}-${r.id}`}
                d={d}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={faint ? 1.5 : 2.4}
                strokeOpacity={faint ? 0.55 : 1}
                strokeDasharray={faint && !animate ? "5 5" : undefined}
                strokeLinecap="round"
                {...draw}
              />
            </g>
          );
        })}

        {remaining && remaining.length > 1 && (
          <path
            d={path({ type: "LineString", coordinates: remaining }) ?? ""}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2}
            strokeDasharray="6 6"
            strokeOpacity={0.7}
          />
        )}
        {track && track.length > 1 && (
          <path
            d={path({ type: "LineString", coordinates: track }) ?? ""}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={3}
            strokeLinecap="round"
          />
        )}

        {airports.map((a) => {
          const [x, y] = project(a.lng, a.lat);
          const opacity = a.dim ? 0.5 : 1;
          return a.type === "HELIPORT" ? (
            <g key={a.code} transform={`translate(${x} ${y})`} opacity={opacity}>
              <circle r={a.emphasis ? 7 : 5.5} fill="var(--color-surface-solid)" stroke="var(--color-accent)" strokeWidth={1.6} />
              <text textAnchor="middle" y={a.emphasis ? 3.2 : 2.6} fontSize={a.emphasis ? 9 : 7.5} fontWeight={700} fill="var(--color-accent)">
                H
              </text>
            </g>
          ) : (
            <g key={a.code} transform={`translate(${x} ${y})`} opacity={opacity} stroke="var(--color-blue)" strokeWidth={1.7}>
              <circle r={a.emphasis ? 5.5 : 4.2} fill="var(--color-surface-solid)" />
              {[0, 90, 180, 270].map((deg) => (
                <line key={deg} y1={-(a.emphasis ? 5.5 : 4.2)} y2={-(a.emphasis ? 8.5 : 6.8)} transform={`rotate(${deg})`} strokeLinecap="round" />
              ))}
            </g>
          );
        })}

        {airports.map((a) => {
          const l = labels.get(a.code);
          if (!l) return null;
          return (
            <text
              key={`label-${a.code}`}
              x={l.x}
              y={l.y}
              textAnchor={l.anchor}
              fontSize={a.emphasis ? 13.5 : 12}
              fontWeight={700}
              letterSpacing="0.06em"
              fill={a.dim ? "var(--color-ink-2)" : "var(--color-ink)"}
              stroke="var(--color-paper)"
              strokeWidth={3.5}
              paintOrder="stroke"
              strokeLinejoin="round"
            >
              {a.code}
            </text>
          );
        })}

        {planePos && plane && (
          <g transform={`translate(${planePos[0]} ${planePos[1]}) rotate(${plane.heading ?? 0}) translate(-13 -13) scale(${26 / 64})`}>
            <path d={JET_PATH} fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth={5} paintOrder="stroke" />
          </g>
        )}

        {planes?.map((p) => {
          const [x, y] = project(p.lng, p.lat);
          return (
            <g key={p.id}>
              <g transform={`translate(${x} ${y}) rotate(${p.heading ?? 0}) translate(-11 -11) scale(${22 / 64})`}>
                <path d={JET_PATH} fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth={5} paintOrder="stroke" />
              </g>
              {p.label && (
                <text
                  x={x + 14}
                  y={y + 4}
                  fontSize={11.5}
                  fontWeight={700}
                  fill="var(--color-ink)"
                  stroke="var(--color-paper)"
                  strokeWidth={3.5}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}

        {animate && flyAlong && (
          <g className="fade-in" style={{ animationDelay: "1.6s" }}>
            <animateMotion dur="11s" begin="1.6s" repeatCount="indefinite" rotate="auto">
              <mpath href={`#${uid}-${flyAlong}`} />
            </animateMotion>
            <g transform={`rotate(90) translate(-12 -12) scale(${24 / 64})`}>
              <path d={JET_PATH} fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth={5} paintOrder="stroke" />
            </g>
          </g>
        )}

        {graticuleLabels && (
          <g fontSize={10.5} fill="var(--color-ink-3)" letterSpacing="0.04em">
            {base.meridians.map((m) => (
              <text key={`m${m.text}`} x={m.x + 4} y={16}>
                {m.text}
              </text>
            ))}
            {base.parallels.map((p) => (
              <text key={`p${p.text}`} x={8} y={p.y - 4}>
                {p.text}
              </text>
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}
