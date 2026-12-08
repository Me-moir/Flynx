import type { ReactNode } from "react";

/*
 * Animated button icons, drawn on Lucide's 24px grid so they sit beside the
 * rest of the icon set. Each icon names the parts that move; the motion itself
 * lives in globals.css ("Animated icons") and plays when the button that holds
 * the icon is hovered or focused from the keyboard. Any element with the `btn`
 * or `ai-trigger` class works as that button.
 */

const icons = {
  "arrow-right": (
    <g className="ai-part">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </g>
  ),
  "arrow-left": (
    <g className="ai-part">
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </g>
  ),
  plus: (
    <g className="ai-part">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </g>
  ),
  x: (
    <g className="ai-part">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </g>
  ),
  check: <path className="ai-draw" pathLength={1} d="M20 6 9 17l-5-5" />,
  pencil: (
    <>
      <g className="ai-part">
        <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
        <path d="m15 5 4 4" />
      </g>
      <path className="ai-draw" pathLength={1} d="M13 21h8" />
    </>
  ),
  trash: (
    <>
      <g className="ai-lid">
        <path d="M3 6h18" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </g>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </>
  ),
  printer: (
    <>
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6" />
      <rect className="ai-part" x="6" y="14" width="12" height="8" rx="1" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <g className="ai-part">
        <path d="M12 15V3" />
        <path d="m7 10 5 5 5-5" />
      </g>
    </>
  ),
  search: (
    <g className="ai-part">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </g>
  ),
  grid: (
    <>
      <rect className="ai-cell" x="3" y="3" width="7" height="7" rx="1" />
      <rect className="ai-cell" x="14" y="3" width="7" height="7" rx="1" />
      <rect className="ai-cell" x="14" y="14" width="7" height="7" rx="1" />
      <rect className="ai-cell" x="3" y="14" width="7" height="7" rx="1" />
    </>
  ),
  "log-in": (
    <>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <g className="ai-part">
        <path d="m10 17 5-5-5-5" />
        <path d="M15 12H3" />
      </g>
    </>
  ),
  "log-out": (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <g className="ai-part">
        <path d="m16 17 5-5-5-5" />
        <path d="M21 12H9" />
      </g>
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle className="ai-part" cx="12" cy="7" r="4" />
    </>
  ),
  "user-plus": (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle className="ai-head" cx="9" cy="7" r="4" />
      <g className="ai-part">
        <path d="M19 8v6" />
        <path d="M22 11h-6" />
      </g>
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <g className="ai-part">
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </g>
    </>
  ),
  send: (
    <g className="ai-part">
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </g>
  ),
  plane: (
    <g className="ai-part">
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
    </g>
  ),
  refresh: (
    <g className="ai-part">
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </g>
  ),
  refund: (
    <g className="ai-part">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </g>
  ),
  undo: (
    <g className="ai-part">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
    </g>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="ai-hand-long" d="M12 12V6" />
      <path className="ai-hand-short" d="m12 12 4 2" />
    </>
  ),
  card: (
    <g className="ai-part">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
      <path className="ai-draw" pathLength={1} d="M6 15h4" />
    </g>
  ),
  wallet: (
    <>
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
      <path className="ai-part" d="M18 12a2 2 0 0 0 0 4h4v-4z" />
    </>
  ),
  sparkles: (
    <>
      <path
        className="ai-part"
        d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"
      />
      <g className="ai-twinkle">
        <path d="M20 3v4" />
        <path d="M22 5h-4" />
      </g>
      <g className="ai-twinkle">
        <path d="M4 17v2" />
        <path d="M5 18H3" />
      </g>
    </>
  ),
  tag: (
    <g className="ai-part">
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
    </g>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path className="ai-draw" pathLength={1} d="m9 12 2 2 4-4" />
    </>
  ),
  ticket: (
    <g className="ai-part">
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2" />
      <path d="M13 17v2" />
      <path d="M13 11v2" />
    </g>
  ),
  eye: (
    <g className="ai-part">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </g>
  ),
  key: (
    <g className="ai-part">
      <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
      <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
    </g>
  ),
  chart: (
    <>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path className="ai-bar" d="M8 17v-3" />
      <path className="ai-bar" d="M13 17V5" />
      <path className="ai-bar" d="M18 17V9" />
    </>
  ),
  list: (
    <>
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
      <path className="ai-draw" pathLength={1} d="M8 6h13" />
      <path className="ai-draw" pathLength={1} d="M8 12h13" />
      <path className="ai-draw" pathLength={1} d="M8 18h13" />
    </>
  ),
  pin: (
    <g className="ai-part">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </g>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

/** Icons that read as "go forward" and so sit after the label. */
export const trailingIcons: ReadonlySet<IconName> = new Set(["arrow-right"]);

export function AnimatedIcon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ai ai-${name} shrink-0 overflow-visible ${className}`}
      aria-hidden
      focusable="false"
    >
      {icons[name]}
    </svg>
  );
}
