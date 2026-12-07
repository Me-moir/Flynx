import { useId, type ReactNode } from "react";
import type { AircraftCategory } from "@/lib/types";

/**
 * Side-view portraits of the kinds of aircraft on FLYNX, drawn for FLYNX (no operator liveries, no text).
 * Each model is matched to the closest class, so a Gulfstream G650ER and a HondaJet don't share a picture.
 * Colours come from CSS variables (--ac-*, --stage-*) so the art follows the night and day themes.
 */
export type ArtKind =
  | "jet-heavy"
  | "jet-mid"
  | "jet-light"
  | "turboprop-single"
  | "turboprop-twin"
  | "heli-light"
  | "heli-twin"
  | "piston";

export function artKind(category: AircraftCategory, model = ""): ArtKind {
  const m = model.toLowerCase();
  switch (category) {
    case "JET":
      if (/g ?[5-8]\d0|global|falcon ?[6-9]x|falcon 7|lineage|acj|bbj|ultra|long range/.test(m)) return "jet-heavy";
      if (/challenger|praetor|legacy|latitude|longitude|sovereign|citation x|falcon|g280|hawker|learjet 7/.test(m)) return "jet-mid";
      return "jet-light";
    case "TURBOPROP":
      return /king ?air|twin|atr|dash|cheyenne|conquest|b200|b350|beech ?1900/.test(m) ? "turboprop-twin" : "turboprop-single";
    case "HELICOPTER":
      return /aw1[3-9]9|aw169|s-?76|s-?92|h1[4-7]5|h160|ec1[3-5]5|bell 4(12|29)|bell 525|twin/.test(m) ? "heli-twin" : "heli-light";
    default:
      return "piston";
  }
}

export const artKindLabel: Record<ArtKind, string> = {
  "jet-heavy": "long-range business jet",
  "jet-mid": "midsize business jet",
  "jet-light": "light business jet",
  "turboprop-single": "single-engine turboprop",
  "turboprop-twin": "twin-engine turboprop",
  "heli-light": "light helicopter",
  "heli-twin": "twin-engine helicopter",
  piston: "piston aircraft",
};

const r = (n: number) => Math.round(n * 10) / 10;

interface Paint {
  body: string;
  shade: string;
  glass: string;
  dark: string;
  stripe: string;
  pin: string;
  rotor: string;
}

/**
 * An aircraft portrait. With `stage`, it floats in its own sky (cards and heroes);
 * without, it is just the aircraft on a transparent background.
 */
export function AircraftArt({
  kind,
  className,
  stage = true,
  title,
  bank = -3,
  fit = "meet",
  zoom = 1,
}: {
  kind: ArtKind;
  className?: string;
  stage?: boolean;
  title?: string;
  /** Climb angle in degrees (negative is nose up). */
  bank?: number;
  /** "slice" fills a box of any shape, cropping the sky. */
  fit?: "meet" | "slice";
  /** Scales the aircraft within its sky, to keep it whole in a cropped box. */
  zoom?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `${n}-${uid}`;
  const paint: Paint = {
    body: `url(#${id("body")})`,
    shade: "var(--ac-lo)",
    glass: `url(#${id("glass")})`,
    dark: "var(--ac-dark)",
    stripe: "var(--ac-stripe)",
    pin: "var(--ac-pin)",
    rotor: "var(--ac-rotor)",
  };
  const scale = r(SCALE[kind] * zoom);
  return (
    <svg viewBox="0 0 480 240" preserveAspectRatio={`xMidYMid ${fit}`} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id("body")} x1="0" y1="-50" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--ac-hi)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--ac-mid)" }} />
          <stop offset="1" style={{ stopColor: "var(--ac-lo)" }} />
        </linearGradient>
        <linearGradient id={id("glass")} x1="0" y1="-40" x2="0" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--ac-glass-hi)" }} />
          <stop offset="1" style={{ stopColor: "var(--ac-dark)" }} />
        </linearGradient>
        {stage && (
          <>
            <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--stage-1)" }} />
              <stop offset="0.6" style={{ stopColor: "var(--stage-2)" }} />
              <stop offset="1" style={{ stopColor: "var(--stage-3)" }} />
            </linearGradient>
            <radialGradient id={id("sun")} cx="0.78" cy="1.05" r="0.75">
              <stop offset="0" style={{ stopColor: "var(--stage-sun)", stopOpacity: 0.85 }} />
              <stop offset="1" style={{ stopColor: "var(--stage-sun)", stopOpacity: 0 }} />
            </radialGradient>
            <filter id={id("blur")} x="-20%" y="-400%" width="140%" height="900%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </>
        )}
      </defs>
      {stage && (
        <g>
          <rect width="480" height="240" fill={`url(#${id("sky")})`} />
          <rect width="480" height="240" fill={`url(#${id("sun")})`} />
          <g filter={`url(#${id("blur")})`} opacity="0.55">
            <ellipse cx="120" cy="196" rx="170" ry="7" style={{ fill: "var(--stage-cloud)" }} />
            <ellipse cx="390" cy="210" rx="140" ry="6" style={{ fill: "var(--stage-cloud)" }} />
            <ellipse cx="300" cy="62" rx="120" ry="4" style={{ fill: "var(--stage-cloud)" }} opacity="0.6" />
          </g>
        </g>
      )}
      <g transform={`translate(240 ${kind.startsWith("heli") ? 132 : 122}) rotate(${bank}) scale(${scale})`}>{DRAW[kind](paint)}</g>
    </svg>
  );
}

const SCALE: Record<ArtKind, number> = {
  "jet-heavy": 1.18,
  "jet-mid": 1.22,
  "jet-light": 1.3,
  "turboprop-single": 1.3,
  "turboprop-twin": 1.24,
  "heli-light": 1.12,
  "heli-twin": 1.0,
  piston: 1.3,
};

// ---------------------------------------------------------------- jets (one parametric body)

function businessJet(p: Paint, o: { L: number; H: number; windows: number; winW: number; winH: number; engL: number; engH: number; finH: number }): ReactNode {
  const { L, H } = o;
  const X = (f: number) => r(-L / 2 + f * L);
  const top = -H / 2;
  const bot = H / 2;
  const fuselage = [
    `M${X(0)} ${r(0.08 * H)}`,
    `C${X(0.015)} ${r(-0.28 * H)} ${X(0.07)} ${r(top)} ${X(0.17)} ${r(top)}`,
    `L${X(0.86)} ${r(top)}`,
    `C${X(0.93)} ${r(top)} ${X(0.975)} ${r(top + 0.08 * H)} ${X(1)} ${r(top + 0.22 * H)}`,
    `L${X(1)} ${r(top + 0.36 * H)}`,
    `C${X(0.9)} ${r(bot - 0.05 * H)} ${X(0.78)} ${r(bot)} ${X(0.66)} ${r(bot)}`,
    `L${X(0.1)} ${r(bot)}`,
    `C${X(0.04)} ${r(bot)} ${X(0.008)} ${r(0.34 * H)} ${X(0)} ${r(0.08 * H)}Z`,
  ].join("");
  const winY = r(-0.07 * H);
  const pitch = o.winW * 1.95;
  const windows = Array.from({ length: o.windows }, (_, i) => r(X(0.27) + i * pitch));
  const ex = X(0.665);
  const ey = r(top + 0.17 * H);
  const e = { l: o.engL, h: o.engH };
  const finBase = X(0.79);
  const finTop = r(top - o.finH);
  return (
    <g>
      {/* near wing, swept back and seen from slightly below */}
      <path d={`M${X(0.38)} ${r(bot - 0.12 * H)}L${X(0.58)} ${r(bot - 0.1 * H)}L${X(0.68)} ${r(bot + 0.62 * H)}L${X(0.6)} ${r(bot + 0.66 * H)}Z`} fill={p.shade} />
      <path d={`M${X(0.655)} ${r(bot + 0.62 * H)}L${X(0.69)} ${r(bot + 0.2 * H)}L${X(0.7)} ${r(bot + 0.22 * H)}L${X(0.67)} ${r(bot + 0.66 * H)}Z`} fill={p.shade} />
      {/* fin and T-tail */}
      <path d={`M${finBase} ${r(top + 1)}L${X(0.9)} ${finTop}L${X(0.965)} ${finTop}L${X(0.99)} ${r(top + 0.2 * H)}Z`} fill={p.body} />
      <path d={`M${X(0.875)} ${r(finTop + 2.6)}L${X(1.02)} ${r(finTop - 0.6)}L${X(1.035)} ${r(finTop + 1.4)}L${X(0.9)} ${r(finTop + 5.2)}Z`} fill={p.shade} />
      {/* fuselage */}
      <path d={fuselage} fill={p.body} />
      {/* cheatline and pinstripe */}
      <path d={`M${X(0.09)} ${r(0.17 * H)}L${X(0.84)} ${r(0.17 * H)}C${X(0.9)} ${r(0.15 * H)} ${X(0.95)} ${r(0.05 * H)} ${X(0.99)} ${r(-0.06 * H)}`} fill="none" stroke={p.stripe} strokeWidth={r(0.07 * H)} strokeLinecap="round" />
      <path d={`M${X(0.11)} ${r(0.25 * H)}L${X(0.8)} ${r(0.25 * H)}`} fill="none" stroke={p.pin} strokeWidth={r(0.025 * H)} strokeLinecap="round" />
      {/* windscreen and cabin windows */}
      <path d={`M${X(0.075)} ${r(-0.16 * H)}L${X(0.13)} ${r(top + 0.13 * H)}L${X(0.168)} ${r(top + 0.1 * H)}L${X(0.162)} ${r(-0.1 * H)}Z`} fill={p.glass} />
      <g fill={p.glass}>
        {windows.map((x) => (
          <ellipse key={x} cx={x} cy={winY} rx={r(o.winW / 2)} ry={r(o.winH / 2)} />
        ))}
      </g>
      {/* door seam */}
      <rect x={X(0.185)} y={r(top + 0.16 * H)} width={r(0.045 * L)} height={r(0.64 * H)} rx={r(0.06 * H)} fill="none" stroke={p.shade} strokeOpacity="0.6" strokeWidth="0.8" />
      {/* rear-mounted engine on a short pylon */}
      <path d={`M${r(ex + 0.25 * e.l)} ${r(ey + 0.3 * e.h)}L${r(ex + 0.7 * e.l)} ${r(ey + 0.3 * e.h)}L${r(ex + 0.78 * e.l)} ${r(ey + 0.62 * e.h)}L${r(ex + 0.2 * e.l)} ${r(ey + 0.62 * e.h)}Z`} fill={p.shade} />
      <path
        d={`M${r(ex + 0.06 * e.l)} ${r(ey - e.h / 2)}L${r(ex + 0.8 * e.l)} ${r(ey - 0.42 * e.h)}C${r(ex + 0.94 * e.l)} ${r(ey - 0.36 * e.h)} ${r(ex + e.l)} ${r(ey - 0.2 * e.h)} ${r(ex + e.l)} ${r(ey)}C${r(ex + e.l)} ${r(ey + 0.2 * e.h)} ${r(ex + 0.94 * e.l)} ${r(ey + 0.36 * e.h)} ${r(ex + 0.8 * e.l)} ${r(ey + 0.42 * e.h)}L${r(ex + 0.06 * e.l)} ${r(ey + e.h / 2)}C${r(ex - 0.02 * e.l)} ${r(ey + e.h / 2)} ${r(ex - 0.02 * e.l)} ${r(ey - e.h / 2)} ${r(ex + 0.06 * e.l)} ${r(ey - e.h / 2)}Z`}
        fill={p.body}
      />
      <path d={`M${r(ex + 0.08 * e.l)} ${r(ey + 0.18 * e.h)}L${r(ex + 0.86 * e.l)} ${r(ey + 0.16 * e.h)}`} stroke={p.shade} strokeOpacity="0.5" strokeWidth="1" />
      <ellipse cx={r(ex + 0.045 * e.l)} cy={ey} rx={r(0.05 * e.l)} ry={r(e.h / 2 - 1.2)} fill={p.dark} />
      <path d={`M${r(ex + e.l - 0.5)} ${r(ey - 0.24 * e.h)}L${r(ex + e.l + 0.07 * e.l)} ${r(ey - 0.16 * e.h)}L${r(ex + e.l + 0.07 * e.l)} ${r(ey + 0.16 * e.h)}L${r(ex + e.l - 0.5)} ${r(ey + 0.24 * e.h)}Z`} fill={p.dark} opacity="0.75" />
      <path d={`M${r(ex + 0.1 * e.l)} ${r(ey - e.h / 2 + 0.6)}L${r(ex + 0.78 * e.l)} ${r(ey - 0.42 * e.h + 0.6)}`} stroke="var(--ac-rim)" strokeWidth="0.9" strokeLinecap="round" />
      {/* light catching the roof */}
      <path d={`M${X(0.135)} ${r(top + 0.5)}L${X(0.86)} ${r(top + 0.5)}`} fill="none" stroke="var(--ac-rim)" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

// ---------------------------------------------------------------- turboprops

function propDisc(x: number, y: number, ry: number) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx="3.4" ry={ry} style={{ fill: "var(--ac-rotor)" }} opacity="0.3" />
      <path d={`M${x} ${y - ry + 4}L${x} ${y + ry - 4}`} style={{ stroke: "var(--ac-rotor)" }} strokeWidth="1.2" opacity="0.5" />
    </g>
  );
}

function singleTurboprop(p: Paint) {
  return (
    <g>
      {/* low wing */}
      <path d="M-46 17 12 17 16 36 -36 40Z" fill={p.shade} />
      {/* T-tail */}
      <path d="M86 -20 116 -70 138 -70 146 -9Z" fill={p.body} />
      <path d="M110 -67 162 -72 163 -68 115 -63Z" fill={p.shade} />
      {/* ventral strakes */}
      <path d="M108 4 124 15 130 13 118 2Z" fill={p.shade} />
      {/* fuselage */}
      <path d="M-145 2C-143 -6 -136 -10 -128 -11L-95 -14C-80 -16 -68 -22 -56 -22L80 -21C105 -20 130 -14 145 -8L145 -2C120 2 90 12 60 20L-90 21C-110 21 -126 16 -134 10C-140 7 -144 5 -145 2Z" fill={p.body} />
      <path d="M-120 13 70 13" stroke={p.stripe} strokeWidth="3" strokeLinecap="round" />
      <path d="M-116 17.5 60 17.5" stroke={p.pin} strokeWidth="1" strokeLinecap="round" />
      {/* cowling details, windscreen, windows */}
      <path d="M-101 -14C-102 -4 -102 8 -100 18" fill="none" stroke={p.shade} strokeOpacity="0.55" strokeWidth="0.9" />
      <path d="M-118 -6 -106 -7.5 -105 1 -117 2.5Z" fill={p.dark} opacity="0.75" />
      <path d="M-97 -13.5 -75 -22 -62 -22 -69 -10.5Z" fill={p.glass} />
      <g fill={p.glass}>
        {[-40, -17, 6, 29, 52].map((x) => (
          <rect key={x} x={x - 6.5} y="-17.5" width="13" height="11" rx="4" />
        ))}
      </g>
      <path d="M-148 2C-148 -3 -146 -6 -142 -6L-139 -6 -139 9 -142 9C-146 9 -148 6 -148 2Z" fill={p.dark} />
      {propDisc(-150, 2, 44)}
      <path d="M-128 -11.4 -95 -14.4C-80 -16.4 -68 -22.4 -56 -22.4L80 -21.4" fill="none" stroke="var(--ac-rim)" strokeWidth="1" />
    </g>
  );
}

function twinTurboprop(p: Paint) {
  return (
    <g>
      <path d="M-60 20 20 20 24 38 -48 42Z" fill={p.shade} />
      <path d="M92 -27 120 -78 140 -78 150 -12Z" fill={p.body} />
      <path d="M114 -75 166 -80 167 -76 119 -71Z" fill={p.shade} />
      <path d="M-150 4C-146 -8 -132 -16 -112 -18C-100 -19 -92 -24 -78 -27L70 -27C100 -26 128 -18 150 -10L150 -4C126 4 96 14 66 21L-96 22C-120 22 -142 14 -150 4Z" fill={p.body} />
      <path d="M-128 12 76 12" stroke={p.stripe} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M-122 16.5 66 16.5" stroke={p.pin} strokeWidth="1" strokeLinecap="round" />
      <path d="M-104 -18 -84 -26 -74 -26 -90 -15Z" fill={p.glass} />
      <g fill={p.glass}>
        {[-52, -30, -8, 14, 36, 58].map((x) => (
          <rect key={x} x={x - 6} y="-19" width="12" height="12" rx="5.5" />
        ))}
      </g>
      {/* engine nacelle on the near wing, with its propeller */}
      <path d="M-84 14C-84 4 -76 2 -64 2L0 3C12 4 18 10 22 16L0 22-64 26C-76 26 -84 22 -84 14Z" fill={p.body} />
      <path d="M-84 14C-84 4 -76 2 -64 2L-60 2-60 26-64 26C-76 26 -84 22 -84 14Z" fill={p.shade} opacity="0.35" />
      <path d="M-50 8 -40 8 -40 13 -50 13Z" fill={p.dark} opacity="0.6" />
      <path d="M-90 14C-90 10 -88 8 -85 8L-84 8-84 20-85 20C-88 20 -90 18 -90 14Z" fill={p.dark} />
      {propDisc(-92, 14, 36)}
      <path d="M-112 -18.4C-100 -19.4 -92 -24.4 -78 -27.4L70 -27.4" fill="none" stroke="var(--ac-rim)" strokeWidth="1" />
    </g>
  );
}

// ---------------------------------------------------------------- helicopters

function rotor(cx: number, cy: number, span: number) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={span} ry="4.5" style={{ fill: "var(--ac-rotor)" }} opacity="0.22" />
      <path d={`M${cx - span} ${cy + 2.2}L${cx - 8} ${cy - 0.8}L${cx - 8} ${cy + 1.6}L${cx - span} ${cy + 3.6}Z`} style={{ fill: "var(--ac-dark)" }} opacity="0.85" />
      <path d={`M${cx + span} ${cy + 1.2}L${cx + 8} ${cy - 0.8}L${cx + 8} ${cy + 1.6}L${cx + span} ${cy + 2.6}Z`} style={{ fill: "var(--ac-dark)" }} opacity="0.75" />
    </g>
  );
}

function lightHelicopter(p: Paint) {
  return (
    <g>
      {/* tail boom, stabiliser, fin and tail rotor */}
      <path d="M44 -28 142 -24 142 -17 46 -9Z" fill={p.body} />
      <path d="M92 -23 116 -23 118 -17 94 -17Z" fill={p.shade} />
      <path d="M128 -23 146 -56 155 -56 151 -16Z" fill={p.body} />
      <path d="M135 -17 150 -2 155 -2 149 -17Z" fill={p.shade} />
      <circle cx="148" cy="-34" r="15" style={{ fill: "var(--ac-rotor)" }} opacity="0.22" />
      <circle cx="148" cy="-34" r="2.6" fill={p.dark} />
      {/* skids */}
      <path d="M-70 14C-72 22 -74 29 -77 35M22 8C24 19 26 28 28 35" fill="none" stroke={p.shade} strokeWidth="3" strokeLinecap="round" />
      <path d="M-114 25C-110 33 -102 35 -92 35L48 35" fill="none" stroke={p.dark} strokeWidth="3.4" strokeLinecap="round" />
      {/* cabin */}
      <path d="M-122 6C-124 -14 -112 -36 -86 -44C-64 -51 -30 -52 -6 -50L26 -46C40 -45 48 -40 52 -32L58 -14C60 -8 56 0 46 4L-60 16C-90 18 -116 16 -122 6Z" fill={p.body} />
      <path d="M-12 -50C-10 -58 0 -62 14 -62L34 -60C42 -58 46 -52 46 -46Z" fill={p.body} />
      <path d="M-4 -60 40 -58" stroke="var(--ac-rim)" strokeWidth="1" />
      <path d="M-118 2C-118 -16 -108 -34 -86 -41L-66 -44-70 -6-112 4Z" fill={p.glass} />
      <rect x="-60" y="-37" width="38" height="33" rx="7" fill={p.glass} />
      <rect x="-15" y="-35" width="28" height="27" rx="6" fill={p.glass} />
      <path d="M-104 10 40 0" stroke={p.stripe} strokeWidth="3" strokeLinecap="round" />
      {/* mast, hub and main rotor */}
      <rect x="-1" y="-74" width="6" height="14" rx="2" fill={p.dark} />
      <rect x="-9" y="-80" width="22" height="7" rx="3" fill={p.dark} />
      {rotor(2, -78, 172)}
    </g>
  );
}

function twinHelicopter(p: Paint) {
  return (
    <g>
      <path d="M66 -40 178 -31 178 -22 70 -12Z" fill={p.body} />
      <path d="M140 -30 172 -31 174 -24 142 -24Z" fill={p.shade} />
      <path d="M164 -30 186 -72 197 -72 193 -24Z" fill={p.body} />
      <circle cx="191" cy="-50" r="20" style={{ fill: "var(--ac-rotor)" }} opacity="0.22" />
      <circle cx="191" cy="-50" r="3" fill={p.dark} />
      {/* cabin */}
      <path d="M-150 0C-150 -16 -142 -30 -124 -38C-112 -44 -96 -48 -80 -50L40 -52C54 -52 64 -46 70 -36L76 -18C78 -10 72 -2 60 2L-110 14C-136 14 -150 10 -150 0Z" fill={p.body} />
      <path d="M-40 -52C-36 -62 -20 -66 0 -66L50 -64C60 -62 66 -58 68 -52Z" fill={p.body} />
      <path d="M-30 -64 60 -62" stroke="var(--ac-rim)" strokeWidth="1" />
      <path d="M52 -62 62 -62 62 -56 52 -56Z" fill={p.dark} opacity="0.7" />
      <path d="M-138 -14C-132 -28 -116 -40 -96 -46L-82 -48-86 -16-130 -8Z" fill={p.glass} />
      <g fill={p.glass}>
        <rect x="-72" y="-40" width="25" height="23" rx="5" />
        <rect x="-38" y="-40" width="25" height="23" rx="5" />
        <rect x="-4" y="-40" width="25" height="23" rx="5" />
      </g>
      <rect x="-43" y="-45" width="68" height="54" rx="4" fill="none" stroke={p.shade} strokeOpacity="0.55" strokeWidth="0.9" />
      <path d="M-136 4 64 -6" stroke={p.stripe} strokeWidth="3.2" strokeLinecap="round" />
      {/* sponson with the main gear stowed */}
      <path d="M-30 8C-30 2 -24 -2 -12 -2L30 -4C42 -4 48 4 46 12L40 18-20 20C-28 20 -30 14 -30 8Z" fill={p.body} />
      <path d="M-30 8C-30 2 -24 -2 -12 -2L30 -4C42 -4 48 4 46 12L40 18-20 20C-28 20 -30 14 -30 8Z" fill={p.shade} opacity="0.35" />
      {/* mast, hub and main rotor */}
      <rect x="-9" y="-80" width="8" height="16" rx="2" fill={p.dark} />
      <rect x="-19" y="-86" width="28" height="8" rx="3" fill={p.dark} />
      {rotor(-5, -84, 205)}
    </g>
  );
}

function pistonSingle(p: Paint) {
  return (
    <g>
      {/* fixed gear */}
      <path d="M-108 14 -112 30M-22 14 -14 30" stroke={p.shade} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="-112" cy="33" r="6.5" fill={p.dark} />
      <circle cx="-14" cy="34" r="7.5" fill={p.dark} />
      {/* tail */}
      <path d="M100 -14 124 -58 136 -58 142 -12Z" fill={p.body} />
      <path d="M116 -12 152 -13 152 -9 118 -8Z" fill={p.shade} />
      {/* fuselage */}
      <path d="M-140 0C-138 -8 -130 -12 -120 -13L-96 -16C-84 -18 -74 -34 -60 -38L20 -38C40 -36 60 -22 80 -16L140 -12 140 -6 70 4C40 8 0 14 -30 16L-100 14C-124 12 -136 8 -140 0Z" fill={p.body} />
      <path d="M-120 6 60 -2" stroke={p.stripe} strokeWidth="3" strokeLinecap="round" />
      <path d="M-58 -34 -8 -34 -8 -14 -66 -14Z" fill={p.glass} />
      <path d="M-2 -34 18 -34 26 -20 -2 -20Z" fill={p.glass} />
      <path d="M-92 -15 -72 -34 -66 -34 -84 -13Z" fill={p.glass} />
      {/* high wing and strut */}
      <path d="M-22 12 -34 -38" stroke={p.shade} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-70 -37C-71 -43 -67 -47 -58 -47.5L4 -44.5C8 -44.2 10 -41.5 8 -39L4 -37Z" fill={p.body} />
      <path d="M-58 -47.9 4 -44.9" stroke="var(--ac-rim)" strokeWidth="1" />
      <path d="M-143 0C-143 -4 -141 -6 -138 -6L-136 -6-136 6-138 6C-141 6 -143 4 -143 0Z" fill={p.dark} />
      {propDisc(-145, 0, 32)}
    </g>
  );
}

const DRAW: Record<ArtKind, (p: Paint) => ReactNode> = {
  "jet-heavy": (p) => businessJet(p, { L: 340, H: 40, windows: 7, winW: 10.5, winH: 13, engL: 70, engH: 25, finH: 54 }),
  "jet-mid": (p) => businessJet(p, { L: 300, H: 38, windows: 6, winW: 9.5, winH: 11.5, engL: 62, engH: 23, finH: 49 }),
  "jet-light": (p) => businessJet(p, { L: 250, H: 35, windows: 5, winW: 9, winH: 10.5, engL: 52, engH: 20, finH: 44 }),
  "turboprop-single": singleTurboprop,
  "turboprop-twin": twinTurboprop,
  "heli-light": lightHelicopter,
  "heli-twin": twinHelicopter,
  piston: pistonSingle,
};
