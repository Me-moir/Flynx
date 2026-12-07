// Builds src/lib/geo/region.json — the coastlines drawn on FLYNX's chart-style maps.
// Source: Natural Earth 1:50m country shapes (world-atlas). Run with `npm run build:map`.
// The output is committed, so this only needs to run again if the region or detail changes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const outFile = join(here, "..", "src", "lib", "geo", "region.json");

// Philippines plus the neighbours our international routes reach (Hong Kong, Singapore).
const W = 100, E = 132, S = -3, N = 26;
const TOLERANCE = 0.012; // degrees (~1.3 km) for Douglas–Peucker simplification
const DIGITS = 3;

const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
const countries = feature(topo, topo.objects.countries).features;

const atX = (a, b, x) => [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])];
const atY = (a, b, y) => [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y];
const edges = [
  { inside: (p) => p[0] >= W, cut: (a, b) => atX(a, b, W) },
  { inside: (p) => p[0] <= E, cut: (a, b) => atX(a, b, E) },
  { inside: (p) => p[1] >= S, cut: (a, b) => atY(a, b, S) },
  { inside: (p) => p[1] <= N, cut: (a, b) => atY(a, b, N) },
];

/** Sutherland–Hodgman clip of a closed ring against the region rectangle. */
function clip(ring) {
  let out = ring.slice(0, -1);
  for (const { inside, cut } of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) {
        out.push(cut(prev, cur));
      }
    }
    if (out.length === 0) return null;
  }
  return out.length >= 3 ? [...out, out[0]] : null;
}

function perpendicular(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplify(points) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let max = 0, index = -1;
    for (let i = s + 1; i < e; i++) {
      const d = perpendicular(points[i], points[s], points[e]);
      if (d > max) { max = d; index = i; }
    }
    if (max > TOLERANCE && index > 0) {
      keep[index] = 1;
      stack.push([s, index], [index, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Planar signed area in lon/lat (positive = counter-clockwise). */
const signedArea = (ring) => {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return sum / 2;
};

const round = (v) => Number(v.toFixed(DIGITS));
const features = [];
let pointCount = 0;

for (const country of countries) {
  const geom = country.geometry;
  if (!geom) continue;
  const polygons = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
  const kept = [];
  for (const polygon of polygons) {
    const rings = [];
    polygon.forEach((ring, ringIndex) => {
      const clipped = clip(ring);
      if (!clipped) return;
      // A closed ring needs its first and last point kept; split it so DP works on an open line.
      const simplified = simplify(clipped).map(([x, y]) => [round(x), round(y)]);
      if (simplified.length < 4) return;
      // d3-geo expects clockwise exterior rings and counter-clockwise holes (in lon/lat with y up).
      const area = signedArea(simplified);
      if (Math.abs(area) < 0.0004) return; // drop specks smaller than ~5 km²
      const wantClockwise = ringIndex === 0;
      if ((area > 0) === wantClockwise) simplified.reverse();
      rings.push(simplified);
    });
    if (rings.length) kept.push(rings);
  }
  if (!kept.length) continue;
  pointCount += kept.flat(2).length;
  const name = country.properties?.name ?? "";
  features.push({
    type: "Feature",
    properties: { name, home: name === "Philippines" ? 1 : 0 },
    geometry: { type: "MultiPolygon", coordinates: kept },
  });
}

mkdirSync(dirname(outFile), { recursive: true });
const json = JSON.stringify({ type: "FeatureCollection", bbox: [W, S, E, N], features });
writeFileSync(outFile, json);
console.log(`Wrote ${features.length} countries, ${pointCount} points, ${(json.length / 1024).toFixed(0)} KB → ${outFile}`);
console.log(features.map((f) => f.properties.name).join(", "));
