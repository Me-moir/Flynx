import { useId } from "react";
import { r1, seeded } from "./random";

/**
 * The FLYNX hero: blue hour over a limestone archipelago (after El Nido and Coron), the sun setting
 * between the karsts, and a business jet gliding in along its contrail. Pure SVG, drawn for FLYNX.
 * The composition keeps the sun near the middle so phones (which crop the sides) keep it. On phones the
 * text runs the full width, so the jet and its contrail are left out rather than crossing the copy.
 */
export function HeroScene({ className, animate = false }: { className?: string; animate?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `${name}-${uid}`;
  const url = (name: string) => `url(#${id(name)})`;

  const SUN_X = 930;
  const HORIZON = 640;

  // Stars in the upper sky.
  const rand = seeded(7);
  const stars = Array.from({ length: 70 }, () => ({
    x: r1(rand() * 1600),
    y: r1(Math.pow(rand(), 1.6) * 360),
    r: r1(0.5 + rand() * 1.1),
    o: r1(0.18 + rand() * 0.6),
  }));

  // Sun glitter on the water, widening with distance from the horizon.
  const g = seeded(31);
  const glitter: { x: number; y: number; w: number; h: number; o: number }[] = [];
  for (let y = HORIZON + 5; y < 1000; y += 3.2 + (y - HORIZON) * 0.028) {
    const depth = (y - HORIZON) / 360;
    const spread = 14 + depth * 210;
    const count = 1 + Math.floor(g() * (2 + depth * 4));
    for (let i = 0; i < count; i++) {
      const dx = (g() - 0.5) * 2 * spread;
      const w = 5 + depth * 30 + g() * 18;
      const centre = 1 - Math.min(1, Math.abs(dx) / spread);
      glitter.push({
        x: r1(SUN_X + dx - w / 2),
        y: r1(y),
        w: r1(w),
        h: r1(0.9 + depth * 2.2),
        o: r1(Math.max(0.05, centre * (0.95 - depth * 0.55))),
      });
    }
  }

  // Treetops along the near karst's ridge.
  const t = seeded(11);
  const ridgeTrees = Array.from({ length: 14 }, (_, i) => {
    const x = 1530 + i * 6.4 + t() * 4;
    const ridge = 218 + Math.pow((x - 1576) / 42, 2) * 16;
    const r = 5 + t() * 6;
    return { x: r1(x), y: r1(ridge + r * 0.55), r: r1(r) };
  });

  const leftCluster =
    "M-10 668V470C0 452 8 420 24 404C36 392 52 392 62 404C72 418 74 446 82 462C88 450 92 420 100 392C106 366 116 330 134 318C150 308 168 312 178 330C188 348 190 380 196 408C200 430 204 444 214 452C224 440 232 420 246 414C262 408 274 420 280 440C288 468 292 500 306 522C330 556 372 578 420 596C470 614 520 634 566 668Z";
  const rightCluster =
    "M1150 662C1172 640 1190 612 1210 594C1226 578 1232 552 1250 546C1268 540 1282 556 1290 574C1300 548 1312 510 1334 498C1356 488 1376 504 1380 528C1386 556 1390 580 1404 594C1424 566 1450 548 1476 552C1494 556 1504 566 1514 578L1514 662Z";
  const nearKarst =
    "M1610 1010V230C1580 214 1548 222 1532 246C1518 268 1520 300 1504 318C1490 334 1470 330 1460 350C1448 376 1458 410 1446 440C1432 474 1404 486 1400 520C1396 560 1414 600 1404 640C1392 690 1360 720 1356 770C1352 830 1376 880 1360 930C1350 960 1336 990 1330 1010Z";
  const nearKarstRim =
    "M1532 246C1518 268 1520 300 1504 318C1490 334 1470 330 1460 350C1448 376 1458 410 1446 440C1432 474 1404 486 1400 520C1396 560 1414 600 1404 640C1392 690 1360 720 1356 770";

  // The jet glides in along its contrail, from beyond the right edge to its place above the sun.
  const contrail = "M1700 500C1420 440 1120 352 860 318";
  const jetAt = { x: 860, y: 318 };

  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060d24" />
          <stop offset="0.3" stopColor="#13204a" />
          <stop offset="0.47" stopColor="#30306a" />
          <stop offset="0.56" stopColor="#5d4479" />
          <stop offset="0.6" stopColor="#9c5f7f" />
          <stop offset="0.625" stopColor="#e48b78" />
          <stop offset="0.645" stopColor="#ffc48f" />
        </linearGradient>
        <radialGradient id={id("glow")} cx={SUN_X} cy={HORIZON} r="1" gradientUnits="userSpaceOnUse" gradientTransform={`translate(${SUN_X} ${HORIZON}) scale(720 360) translate(${-SUN_X} ${-HORIZON})`}>
          <stop offset="0" stopColor="#ffe2b0" stopOpacity="0.95" />
          <stop offset="0.18" stopColor="#ffb487" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#d4708a" stopOpacity="0.18" />
          <stop offset="1" stopColor="#5d4479" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("sea")} x1="0" y1={HORIZON} x2="0" y2="1000" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#d99288" />
          <stop offset="0.06" stopColor="#8a6488" />
          <stop offset="0.24" stopColor="#3a3a6e" />
          <stop offset="0.6" stopColor="#172150" />
          <stop offset="1" stopColor="#0a1331" />
        </linearGradient>
        <linearGradient id={id("far")} x1="0" y1="590" x2="0" y2={HORIZON} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7a5f92" />
          <stop offset="1" stopColor="#a1708f" />
        </linearGradient>
        <linearGradient id={id("mid")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1f1d44" />
          <stop offset="1" stopColor="#3a2d5c" />
        </linearGradient>
        <linearGradient id={id("midR")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#47325f" />
          <stop offset="1" stopColor="#241f47" />
        </linearGradient>
        <linearGradient id={id("near")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1d1a3d" />
          <stop offset="0.5" stopColor="#100f2a" />
          <stop offset="1" stopColor="#0a0b22" />
        </linearGradient>
        <linearGradient id={id("reflectFade")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={id("reflectMask")} maskUnits="userSpaceOnUse" x="0" y={HORIZON} width="1600" height="360">
          <rect x="0" y="660" width="1600" height="240" fill={url("reflectFade")} />
        </mask>
        <linearGradient id={id("trail")} x1="1700" y1="500" x2="860" y2="318" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.55" stopColor="#ffe9dd" stopOpacity="0.25" />
          <stop offset="1" stopColor="#fff6ee" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={id("body")} x1="0" y1="-10" x2="0" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff4ea" />
          <stop offset="0.55" stopColor="#e5d7e2" />
          <stop offset="1" stopColor="#8c7fa8" />
        </linearGradient>
        <filter id={id("soft")} x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={id("softer")} x="-20%" y="-300%" width="140%" height="700%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id={id("sunBlur")} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id={id("rim")} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      {/* sky */}
      <rect width="1600" height="1000" fill={url("sky")} />
      <g fill="#fff">
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
        ))}
      </g>
      <rect width="1600" height="1000" fill={url("glow")} />

      {/* high wisps and the lit cloud bands along the horizon */}
      <g filter={url("softer")}>
        <ellipse cx="380" cy="250" rx="320" ry="9" fill="#9b93db" opacity="0.18" />
        <ellipse cx="1180" cy="190" rx="280" ry="7" fill="#aea6e4" opacity="0.14" />
        <ellipse cx="760" cy="420" rx="460" ry="14" fill="#c27a9c" opacity="0.2" />
      </g>
      <g filter={url("soft")}>
        <ellipse cx="860" cy="560" rx="440" ry="12" fill="#ffb08f" opacity="0.42" />
        <ellipse cx="1180" cy="586" rx="300" ry="8" fill="#ffd3a4" opacity="0.5" />
        <ellipse cx="520" cy="598" rx="360" ry="8" fill="#e98aa0" opacity="0.3" />
        <ellipse cx="960" cy="612" rx="220" ry="6" fill="#fff0d2" opacity="0.55" />
      </g>

      {/* the sun, half behind the horizon */}
      <circle cx={SUN_X} cy={HORIZON - 4} r="46" fill="#ffd9a6" opacity="0.5" filter={url("softer")} />
      <circle cx={SUN_X} cy={HORIZON - 2} r="27" fill="#fff3dc" filter={url("sunBlur")} />

      {/* far islands on the horizon */}
      <g fill={url("far")}>
        <path d="M540 641C556 630 566 606 582 598C598 590 612 600 620 614C628 626 640 636 660 641Z" />
        <path d="M748 641C764 628 776 596 792 586C806 578 822 584 830 600C838 616 852 632 876 641Z" opacity="0.92" />
        <path d="M1010 641C1024 634 1036 622 1052 620C1068 618 1080 628 1092 641Z" opacity="0.85" />
        <path d="M352 641C368 632 378 618 392 616C406 614 418 626 426 641Z" opacity="0.8" />
      </g>

      {/* sea */}
      <rect y={HORIZON} width="1600" height={1000 - HORIZON} fill={url("sea")} />
      <ellipse cx={SUN_X} cy="720" rx="70" ry="160" fill="#ffb98a" opacity="0.22" filter={url("softer")} />
      <g fill="#ffdcae">
        {glitter.map((d, i) => (
          <rect key={i} x={d.x} y={d.y} width={d.w} height={d.h} rx={d.h / 2} opacity={d.o} />
        ))}
      </g>

      {/* a bangka (outrigger boat) silhouetted on the sun's path */}
      <g transform="translate(884 742) scale(1.3)" fill="#120f2c">
        <path d="M-36 -4C-31 1 -20 3.6 0 3.6C20 3.6 31 1 36 -4C30 -1.4 20 -0.6 0 -0.6C-20 -0.6 -30 -1.4 -36 -4Z" />
        <path d="M-30 5.6H30" stroke="#120f2c" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M-17 0.6Q-19 3.4 -21 5.6M17 0.6Q19 3.4 21 5.6" fill="none" stroke="#120f2c" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M-6 -0.4V-9.5H9V-0.4" fill="none" stroke="#120f2c" strokeWidth="1" />
        <path d="M-8 -9.6H11L9 -11.8H-6Z" />
        <circle cx="-24" cy="-8.2" r="1.7" />
        <path d="M-25.4 -6.4H-22.6L-22.2 -1H-25.8Z" />
        <path d="M-27 -1.6 -20 -13" stroke="#120f2c" strokeWidth="0.8" />
        <ellipse cx="0" cy="8" rx="34" ry="1.6" fill="#ffdcae" opacity="0.12" />
      </g>

      {/* reflections of the karsts */}
      <g mask={url("reflectMask")} opacity="0.7">
        <path d={leftCluster} transform="translate(0 1336) scale(1 -1)" fill="#140f33" />
        <path d={rightCluster} transform="translate(0 1324) scale(1 -1)" fill="#1a1238" />
      </g>

      {/* middle distance: karst clusters left and right of the sun */}
      <path d={leftCluster} fill={url("mid")} />
      <path d="M134 318C150 308 168 312 178 330C188 348 190 380 196 408" fill="none" stroke="#ff9c86" strokeOpacity="0.4" strokeWidth="2" filter={url("rim")} />
      <path d={rightCluster} fill={url("midR")} />
      <path d="M1150 662C1172 640 1190 612 1210 594C1226 578 1232 552 1250 546" fill="none" stroke="#ffb08a" strokeOpacity="0.45" strokeWidth="2.2" filter={url("rim")} />

      {/* contrail and jet */}
      <g className="max-sm:hidden">
        <path d={contrail} fill="none" stroke={url("trail")} strokeWidth="7" strokeLinecap="round" opacity="0.35" filter={url("rim")} />
        <path
          d={contrail}
          fill="none"
          stroke={url("trail")}
          strokeWidth="2.2"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={animate ? 1 : undefined}
          strokeDashoffset={animate ? 1 : undefined}
        >
          {animate && <animate attributeName="stroke-dashoffset" from="1" to="0" dur="3.4s" begin="0.2s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.22 1 0.36 1" />}
        </path>
        <g transform={animate ? undefined : `translate(${jetAt.x} ${jetAt.y}) rotate(7.4)`}>
          {animate && <animateMotion path={contrail} dur="3.4s" begin="0.2s" fill="freeze" rotate="auto-reverse" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.22 1 0.36 1" />}
          <g transform="scale(0.82)">
            <Jet bodyFill={url("body")} />
          </g>
        </g>
      </g>
      {/* the near karst, backlit, with its jungle ridge */}
      <path d={nearKarst} fill={url("near")} />
      <g fill="#0d0c26">
        {ridgeTrees.map((tr, i) => (
          <circle key={i} cx={tr.x} cy={tr.y} r={tr.r} />
        ))}
      </g>
      <path d={nearKarstRim} fill="none" stroke="#ff9a7c" strokeOpacity="0.5" strokeWidth="3" filter={url("rim")} />

    </svg>
  );
}

/** A unbranded business jet in side view, nose to the left, about 120 units long, centred on the origin. */
function Jet({ bodyFill }: { bodyFill: string }) {
  return (
    <g>
      {/* far wing, seen under the fuselage */}
      <path d="M-12 3.5 16 3.6 31 9.4 24.5 9.9Z" fill="#6e6390" />
      <path d="M28.5 9.2 33.4 2.8 35 3.3 31 9.7Z" fill="#8c7fa8" />
      {/* fin and tailplane */}
      <path d="M32 -8.6 45.5 -26.4 53.8 -26.4 58.4 -5.2Z" fill={bodyFill} />
      <path d="M43.4 -26.3 60.6 -27.4 62.2 -25.7 46.4 -24.5Z" fill="#d7c9da" />
      {/* engine on its pylon */}
      <path d="M26 -9.4 30 -12.4 38 -12.4 39 -9.4Z" fill="#9c8fb2" />
      <path d="M20.6 -13.6C20.6 -17 24.4 -18.3 31.5 -18.3L42.6 -18.3C46.4 -18.3 47.6 -16.2 46.6 -13.8L44.4 -11.9 24.6 -11.9C21.8 -11.9 20.6 -12.5 20.6 -13.6Z" fill={bodyFill} />
      <path d="M20.6 -13.6C20.6 -17 24.4 -18.3 31.5 -18.3L33 -18.3 33 -11.9 24.6 -11.9C21.8 -11.9 20.6 -12.5 20.6 -13.6Z" fill="#5d5280" opacity="0.55" />
      {/* fuselage */}
      <path d="M-60 2C-56 -4 -46 -8.6 -33 -9L30 -9C40 -9 50 -8 58.6 -5.2L60.2 -4.2C58.4 0 50.5 3 40 4L-40 5C-50 5 -57 4.2 -60 2Z" fill={bodyFill} />
      {/* windscreen and cabin windows */}
      <path d="M-47.5 -5.6 -38.6 -8.1 -36.6 -4.9 -45.4 -3.7Z" fill="#241f45" />
      <g fill="#2b2652">
        {[-27, -19.5, -12, -4.5, 3, 10.5].map((x) => (
          <ellipse key={x} cx={x} cy="-3.7" rx="1.75" ry="1.45" />
        ))}
      </g>
      {/* sun catching the upper edge */}
      <path d="M-50 -6.6C-45 -8.4 -38 -9 -33 -9L30 -9C40 -9 50 -8 58.6 -5.2" fill="none" stroke="#fff6ec" strokeWidth="0.9" strokeOpacity="0.9" />
    </g>
  );
}
