import { useId, type ReactNode } from "react";
import { r1, seeded } from "./random";

/**
 * The view from a cabin window on approach: one small illustrated scene per kind of destination.
 * The window shape repeats the FLYNX mark, so a row of these reads as a cabin wall.
 */
export type Scene = "karst" | "beach" | "hills" | "pines" | "city" | "sea";

const SCENE_BY_CODE: Record<string, Scene> = {
  ENI: "karst",
  USU: "karst",
  PPS: "karst",
  MPH: "beach",
  IAO: "beach",
  CEB: "beach",
  ILO: "beach",
  BCD: "beach",
  DVO: "beach",
  SFS: "sea",
  LAO: "sea",
  TAG: "hills",
  BAG: "pines",
  TGYH: "pines",
  MNL: "city",
  CRK: "city",
  MKTH: "city",
  BGCH: "city",
  HKG: "city",
  SIN: "city",
};

export function sceneFor(code: string): Scene {
  return SCENE_BY_CODE[code.toUpperCase()] ?? "sea";
}

/** Places that share a scene get a different time of day or a mirrored view, so a row never repeats. */
const VARIANT: Record<string, { flip?: boolean; day?: boolean }> = {
  USU: { day: true, flip: true },
  PPS: { day: true },
  IAO: { flip: true },
  ILO: { flip: true },
  DVO: { flip: true },
  CRK: { flip: true },
};

const W = 240;
const H = 320;
const HZ = 116; // horizon

export function DestinationArt({
  code,
  className,
  wing = false,
  title,
}: {
  code: string;
  className?: string;
  /** Show the aircraft's wing tip in the lower corner. */
  wing?: boolean;
  title?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `${n}-${uid}`;
  const scene = sceneFor(code);
  const variant = VARIANT[code.toUpperCase()] ?? {};
  const rand = seeded([...code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={id("win")}>
          <rect width={W} height={H} rx="104" ry="104" />
        </clipPath>
        <filter id={id("soft")} x="-30%" y="-200%" width="160%" height="500%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={id("glow")} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <radialGradient id={id("vignette")} cx="0.5" cy="0.5" r="0.62">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </radialGradient>
        <linearGradient id={id("pane")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id("win")})`}>
        <g transform={variant.flip ? `translate(${W} 0) scale(-1 1)` : undefined}>{SCENES[scene]({ id, rand, day: variant.day })}</g>
        {wing && <WingTip />}
        <rect width={W} height={H} fill={`url(#${id("vignette")})`} />
        <rect width={W} height={H} fill={`url(#${id("pane")})`} />
      </g>
      <rect x="0.75" y="0.75" width={W - 1.5} height={H - 1.5} rx="103.3" ry="103.3" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5" />
    </svg>
  );
}

interface Ctx {
  id: (n: string) => string;
  rand: () => number;
  /** Midday light instead of the scene's usual time of day. */
  day?: boolean;
}

function Sky({ id, stops, name = "sky" }: { id: Ctx["id"]; stops: [string, number][]; name?: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id(name)} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([c, o]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
    </>
  );
}

function clouds(ctx: Ctx, color: string, n: number, y0: number, y1: number, opacity = 0.7) {
  return (
    <g filter={`url(#${ctx.id("soft")})`} fill={color} opacity={opacity}>
      {Array.from({ length: n }, (_, i) => {
        const cx = r1(ctx.rand() * W);
        const cy = r1(y0 + ctx.rand() * (y1 - y0));
        return <ellipse key={i} cx={cx} cy={cy} rx={r1(30 + ctx.rand() * 50)} ry={r1(3 + ctx.rand() * 4)} />;
      })}
    </g>
  );
}

function glitter(ctx: Ctx, cx: number, color: string, n = 26) {
  return (
    <g fill={color}>
      {Array.from({ length: n }, (_, i) => {
        const t = ctx.rand();
        const y = HZ + 4 + t * t * 140;
        const spread = 6 + t * 46;
        return <rect key={i} x={r1(cx + (ctx.rand() - 0.5) * spread)} y={r1(y)} width={r1(3 + t * 12)} height="1" opacity={r1(0.25 + (1 - t) * 0.6)} />;
      })}
    </g>
  );
}

// ---------------------------------------------------------------- scenes

function karst(ctx: Ctx) {
  const { id, day } = ctx;
  const c = day
    ? { sky: [["#3f8ad2", 0], ["#86bfe8", 0.55], ["#d8eef6", 0.85], ["#eef8fb", 1]] as [string, number][], sun: "#ffffff", glow: "#fff7e0", cloud: "#ffffff", sea: ["#8fd6dc", "#2aa3b8", "#0c5b7c"], far: "#7fa9b6", near: "#24493f", nearBase: "#1c3b33", right: "#335f52", rim: "#d9fff2", boat: "#0f2c33", glint: "#ffffff" }
    : { sky: [["#273a7a", 0], ["#7d5f9a", 0.5], ["#f0a493", 0.82], ["#ffd2a2", 1]] as [string, number][], sun: "#fff0d6", glow: "#ffd9ad", cloud: "#ffc6b0", sea: ["#d79a9a", "#6e6593", "#1d2a5c"], far: "#8a6f98", near: "#2b2652", nearBase: "#211d45", right: "#38306a", rim: "#ffb98f", boat: "#141233", glint: "#ffe1bd" };
  const sunY = day ? 46 : HZ - 10;
  return (
    <g>
      <Sky id={id} stops={c.sky} />
      <rect width={W} height={HZ + 2} fill={`url(#${id("sky")})`} />
      <circle cx="152" cy={sunY} r="26" fill={c.glow} opacity="0.55" filter={`url(#${id("glow")})`} />
      <circle cx="152" cy={sunY} r="11" fill={c.sun} />
      {clouds(ctx, c.cloud, 5, 40, 100, day ? 0.8 : 0.55)}
      <defs>
        <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.sea[0]} />
          <stop offset="0.25" stopColor={c.sea[1]} />
          <stop offset="1" stopColor={c.sea[2]} />
        </linearGradient>
      </defs>
      <rect y={HZ} width={W} height={H - HZ} fill={`url(#${id("sea")})`} />
      {glitter(ctx, 152, c.glint, day ? 14 : 26)}
      {/* far towers in haze */}
      <path d={`M60 ${HZ}C62 104 66 96 70 96C74 96 75 104 78 106C80 100 84 92 88 94C92 96 92 108 96 ${HZ}Z`} fill={c.far} />
      <path d={`M186 ${HZ}C188 108 190 98 196 96C202 95 204 104 206 110C208 106 212 104 216 108L222 ${HZ}Z`} fill={c.far} />
      {/* the near cluster, cut from limestone */}
      <path d={`M-10 ${HZ + 34}V92C-4 78 6 62 16 60C26 58 30 72 32 84C36 70 42 50 52 48C62 46 66 62 68 76C72 92 76 104 86 112C96 120 110 128 122 ${HZ + 34}Z`} fill={c.near} />
      <path d={`M-10 ${HZ + 34}V92C-4 78 6 62 16 60C26 58 30 72 32 84C36 70 42 50 52 48C62 46 66 62 68 76C72 92 76 104 86 112C96 120 110 128 122 ${HZ + 34}Z`} fill="none" stroke={c.rim} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="0 40 60 400" />
      <path d={`M-10 ${HZ + 34}C30 ${HZ + 46} 80 ${HZ + 48} 130 ${HZ + 34}Z`} fill={c.nearBase} />
      <path d={`M168 ${HZ + 6}C170 100 176 84 186 80C196 76 200 92 202 102C206 96 212 92 220 94C230 96 236 104 250 108V${HZ + 12}Z`} fill={c.right} />
      {/* reflections */}
      <path d={`M-10 ${HZ + 34}C30 ${HZ + 60} 70 ${HZ + 62} 110 ${HZ + 46}`} fill="none" stroke="#120f30" strokeOpacity="0.35" strokeWidth="14" />
      {/* a bangka crossing the lagoon */}
      <g transform={`translate(150 ${HZ + 62})`} fill={c.boat}>
        <path d="M-12 0H12L9 3H-9Z" />
        <path d="M-16 3.6H16" stroke={c.boat} strokeWidth="0.9" />
        <path d="M-2 0V-6H4V0Z" />
      </g>
      <path d={`M128 ${HZ + 66}L176 ${HZ + 66}`} stroke={c.glint} strokeOpacity="0.35" strokeWidth="0.8" />
    </g>
  );
}

function beach(ctx: Ctx) {
  const { id, rand } = ctx;
  const palms = Array.from({ length: 34 }, () => ({ x: 150 + rand() * 110, y: 150 + rand() * 170 }));
  const sails = Array.from({ length: 4 }, () => ({ x: 30 + rand() * 90, y: HZ + 40 + rand() * 120, s: 0.7 + rand() * 0.6 }));
  return (
    <g>
      <Sky id={id} stops={[["#3a86d6", 0], ["#8cc4ee", 0.65], ["#e9f6fb", 1]]} />
      <rect width={W} height={HZ + 2} fill={`url(#${id("sky")})`} />
      {clouds(ctx, "#ffffff", 7, 24, 104, 0.85)}
      <defs>
        <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fcfe4" />
          <stop offset="0.35" stopColor="#25a9c4" />
          <stop offset="1" stopColor="#0b6c9c" />
        </linearGradient>
        <linearGradient id={id("land")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c9a61" />
          <stop offset="1" stopColor="#1f5b45" />
        </linearGradient>
      </defs>
      <rect y={HZ} width={W} height={H - HZ} fill={`url(#${id("sea")})`} />
      {/* distant island */}
      <path d={`M14 ${HZ + 1}C24 ${HZ - 8} 44 ${HZ - 10} 60 ${HZ - 3}C66 ${HZ - 6} 74 ${HZ - 5} 80 ${HZ + 1}Z`} fill="#5f9bb0" />
      {/* the island: reef, white sand, palms */}
      <path d={`M250 ${HZ + 4}C214 ${HZ + 10} 180 ${HZ + 34} 160 ${HZ + 80}C146 ${HZ + 112} 134 ${HZ + 160} 116 ${H + 10}H250Z`} fill="#8fe6da" opacity="0.65" />
      <path d={`M250 ${HZ + 8}C220 ${HZ + 14} 190 ${HZ + 38} 172 ${HZ + 82}C160 ${HZ + 112} 150 ${HZ + 160} 136 ${H + 10}H250Z`} fill="#f7ecd6" />
      <path d={`M250 ${HZ + 10}C228 ${HZ + 18} 202 ${HZ + 42} 188 ${HZ + 84}C178 ${HZ + 114} 170 ${HZ + 160} 160 ${H + 10}H250Z`} fill={`url(#${id("land")})`} />
      <g fill="#174536">
        {palms.map((p, i) => (
          <circle key={i} cx={r1(p.x)} cy={r1(p.y)} r={r1(2 + (p.y - 150) / 60)} opacity="0.8" />
        ))}
      </g>
      {/* paraw sailboats */}
      {sails.map((s, i) => (
        <g key={i} transform={`translate(${r1(s.x)} ${r1(s.y)}) scale(${r1(s.s)})`}>
          <path d="M-10 6L10 12" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1" />
          <path d="M0 -10L5 4H-4Z" fill="#ffffff" />
          <path d="M-5 5H6" stroke="#0b3b52" strokeWidth="1.2" />
        </g>
      ))}
    </g>
  );
}

function hills(ctx: Ctx) {
  const { id, rand } = ctx;
  const domes = Array.from({ length: 70 }, () => {
    const t = Math.pow(rand(), 1.35);
    return { x: rand() * (W + 40) - 20, y: HZ + 3 + t * (H - HZ + 10), s: 3 + t * 24 };
  }).sort((a, b) => a.y - b.y);
  return (
    <g>
      <Sky id={id} stops={[["#6ea6dc", 0], ["#b5d3ea", 0.6], ["#f6dfbf", 1]]} />
      <rect width={W} height={HZ + 4} fill={`url(#${id("sky")})`} />
      <circle cx="58" cy="60" r="20" fill="#fff4d8" opacity="0.7" filter={`url(#${id("glow")})`} />
      <circle cx="58" cy="60" r="8" fill="#fffaf0" />
      {clouds(ctx, "#ffffff", 5, 30, 100, 0.75)}
      <defs>
        <linearGradient id={id("plain")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9b98e" />
          <stop offset="0.3" stopColor="#7c9a55" />
          <stop offset="1" stopColor="#4d7436" />
        </linearGradient>
        <linearGradient id={id("dome")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c19a5b" />
          <stop offset="0.55" stopColor="#9c773e" />
          <stop offset="1" stopColor="#6e5a2c" />
        </linearGradient>
      </defs>
      <rect y={HZ} width={W} height={H - HZ} fill={`url(#${id("plain")})`} />
      {domes.map((d, i) => (
        <g key={i}>
          <ellipse cx={r1(d.x + d.s * 0.3)} cy={r1(d.y + 1)} rx={r1(d.s * 1.1)} ry={r1(d.s * 0.22)} fill="#2f4a22" opacity="0.35" />
          <path
            d={`M${r1(d.x - d.s)} ${r1(d.y)}C${r1(d.x - d.s * 0.62)} ${r1(d.y - d.s * 1.02)} ${r1(d.x + d.s * 0.62)} ${r1(d.y - d.s * 1.02)} ${r1(d.x + d.s)} ${r1(d.y)}Z`}
            fill={`url(#${id("dome")})`}
            opacity={r1(0.55 + ((d.y - HZ) / (H - HZ)) * 0.45)}
          />
        </g>
      ))}
      <rect y={HZ - 4} width={W} height="26" fill="#f6e7cf" opacity="0.45" filter={`url(#${id("soft")})`} />
    </g>
  );
}

function pines(ctx: Ctx) {
  const { id, rand } = ctx;
  const ridge = (y: number, amp: number, seed: number) => {
    const pts: string[] = [`M-10 ${H + 10}`, `L-10 ${y}`];
    for (let x = -10; x <= W + 10; x += 20) pts.push(`L${x} ${r1(y + Math.sin(x / 31 + seed) * amp + Math.sin(x / 13 + seed * 2) * amp * 0.35)}`);
    pts.push(`L${W + 10} ${H + 10}Z`);
    return pts.join("");
  };
  const trees = (y: number, amp: number, seed: number, n: number, h: number, fill: string) => (
    <g fill={fill}>
      {Array.from({ length: n }, (_, i) => {
        const x = (i / n) * (W + 20) - 10 + rand() * 8;
        const base = y + Math.sin(x / 31 + seed) * amp + Math.sin(x / 13 + seed * 2) * amp * 0.35 + 3;
        const th = h * (0.7 + rand() * 0.6);
        return <path key={i} d={`M${r1(x)} ${r1(base - th)}L${r1(x + th * 0.22)} ${r1(base)}H${r1(x - th * 0.22)}Z`} />;
      })}
    </g>
  );
  return (
    <g>
      <Sky id={id} stops={[["#8fb0d8", 0], ["#d5dbe6", 0.6], ["#f6dccb", 1]]} />
      <rect width={W} height={H} fill={`url(#${id("sky")})`} />
      <circle cx="176" cy="74" r="18" fill="#fff3df" opacity="0.8" filter={`url(#${id("glow")})`} />
      <path d={ridge(HZ - 6, 10, 1)} fill="#9aaec4" />
      <rect y={HZ} width={W} height="20" fill="#f4ece6" opacity="0.7" filter={`url(#${id("soft")})`} />
      <path d={ridge(HZ + 30, 14, 2.5)} fill="#6f8ba3" />
      <rect y={HZ + 40} width={W} height="24" fill="#f4ece6" opacity="0.55" filter={`url(#${id("soft")})`} />
      <path d={ridge(HZ + 80, 16, 4)} fill="#46677a" />
      {trees(HZ + 80, 16, 4, 22, 18, "#3b5b6d")}
      <rect y={HZ + 104} width={W} height="22" fill="#eef0ef" opacity="0.4" filter={`url(#${id("soft")})`} />
      <path d={ridge(HZ + 138, 14, 3)} fill="#263f4b" />
      {trees(HZ + 138, 14, 3, 14, 40, "#1e3440")}
    </g>
  );
}

function city(ctx: Ctx) {
  const { id, rand } = ctx;
  const towers: { x: number; w: number; h: number }[] = [];
  for (let x = -6; x < W + 6; ) {
    const w = 8 + rand() * 14;
    const tall = rand() > 0.72;
    towers.push({ x, w, h: tall ? 46 + rand() * 46 : 14 + rand() * 30 });
    x += w + 1 + rand() * 3;
  }
  const base = HZ + 30;
  return (
    <g>
      <Sky id={id} stops={[["#0a1233", 0], ["#22265d", 0.55], ["#7b4a7c", 0.85], ["#d07a7e", 1]]} />
      <rect width={W} height={base} fill={`url(#${id("sky")})`} />
      <g fill="#fff">
        {Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={r1(rand() * W)} cy={r1(rand() * 70)} r={r1(0.4 + rand() * 0.7)} opacity={r1(0.3 + rand() * 0.6)} />
        ))}
      </g>
      <circle cx="62" cy="40" r="9" fill="#fdf2de" />
      <circle cx="66" cy="37" r="8" fill="#151d48" />
      <rect y={base - 20} width={W} height="22" fill="#ff9f7a" opacity="0.25" filter={`url(#${id("soft")})`} />
      <g fill="#120f33">
        {towers.map((t, i) => (
          <rect key={i} x={r1(t.x)} y={r1(base - t.h)} width={r1(t.w)} height={r1(t.h + 2)} />
        ))}
      </g>
      <g fill="#ffd08f">
        {towers.flatMap((t, i) =>
          Array.from({ length: Math.floor(t.h / 7) }, (_, j) =>
            rand() > 0.55 ? <rect key={`${i}-${j}`} x={r1(t.x + 2 + rand() * (t.w - 5))} y={r1(base - t.h + 4 + j * 7)} width="1.8" height="1.6" opacity={r1(0.55 + rand() * 0.45)} /> : null,
          ),
        )}
      </g>
      <defs>
        <linearGradient id={id("bay")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a5e" />
          <stop offset="1" stopColor="#0b1030" />
        </linearGradient>
      </defs>
      <rect y={base} width={W} height={H - base} fill={`url(#${id("bay")})`} />
      <g fill="#ffcf8f">
        {Array.from({ length: 40 }, (_, i) => {
          const t = rand();
          return <rect key={i} x={r1(rand() * W)} y={r1(base + 3 + t * t * 110)} width={r1(2 + rand() * 9)} height="0.9" opacity={r1(0.2 + (1 - t) * 0.45)} />;
        })}
      </g>
      {/* the bay's shoreline road at the bottom */}
      <path d={`M-10 ${H - 22}C60 ${H - 34} 150 ${H - 30} 250 ${H - 46}`} fill="none" stroke="#ffcf8f" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="2 3" />
    </g>
  );
}

function sea(ctx: Ctx) {
  const { id } = ctx;
  return (
    <g>
      <Sky id={id} stops={[["#4d7fc4", 0], ["#a7c3e4", 0.6], ["#fbe2c4", 1]]} />
      <rect width={W} height={HZ + 2} fill={`url(#${id("sky")})`} />
      <circle cx="80" cy={HZ - 22} r="22" fill="#fff0d2" opacity="0.7" filter={`url(#${id("glow")})`} />
      <circle cx="80" cy={HZ - 22} r="9" fill="#fffaf0" />
      {clouds(ctx, "#ffffff", 8, 20, 106, 0.8)}
      <defs>
        <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9ec3dc" />
          <stop offset="0.3" stopColor="#3f86b8" />
          <stop offset="1" stopColor="#123f78" />
        </linearGradient>
      </defs>
      <rect y={HZ} width={W} height={H - HZ} fill={`url(#${id("sea")})`} />
      <path d={`M150 ${HZ + 1}C160 ${HZ - 12} 182 ${HZ - 16} 198 ${HZ - 6}C206 ${HZ - 10} 216 ${HZ - 8} 224 ${HZ + 1}Z`} fill="#5d84a6" />
      {glitter(ctx, 80, "#fff2d8", 22)}
    </g>
  );
}

const SCENES: Record<Scene, (ctx: Ctx) => ReactNode> = { karst, beach, hills, pines, city, sea };

/** The aircraft's wing tip, reaching into the lower right of the window. */
function WingTip() {
  return (
    <g>
      <defs>
        <linearGradient id="flynx-wing" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b4470" />
          <stop offset="1" stopColor="#141a3a" />
        </linearGradient>
      </defs>
      <path d={`M${W + 6} ${H - 104}L112 ${H - 58}L128 ${H - 46}L${W + 6} ${H - 28}Z`} fill="url(#flynx-wing)" />
      <path d={`M112 ${H - 58}L104 ${H - 98}L113 ${H - 98}L128 ${H - 46}Z`} fill="#20284f" />
      <path d={`M${W + 6} ${H - 104}L112 ${H - 58}L104 ${H - 98}`} fill="none" stroke="#ffd6b3" strokeOpacity="0.55" strokeWidth="1.1" strokeLinejoin="round" />
      <circle cx="107" cy={H - 92} r="1.8" fill="#ff7b7b" />
    </g>
  );
}
