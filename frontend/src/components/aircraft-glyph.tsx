import type { AircraftCategory } from "@/lib/types";

/**
 * Plan-view silhouettes (seen from above, nose up), like aircraft recognition cards.
 * Used instead of stock photos because operators rarely upload their own images.
 */
export function AircraftGlyph({
  category,
  className,
  title,
}: {
  category: AircraftCategory;
  className?: string;
  title?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} fill="currentColor">
      {title && <title>{title}</title>}
      {category === "JET" && <Jet />}
      {category === "HELICOPTER" && <Helicopter />}
      {category === "TURBOPROP" && <Turboprop />}
      {category === "PISTON" && <Piston />}
    </svg>
  );
}

function Jet() {
  return (
    <path d="M32 3.5c2.1 0 3 3.6 3 7.4V23l20.6 12.6c1.4.9 1.9 1.9 1.5 3.6L35 33.7V45l1.3.3 3-.1c.9 0 1.2.5 1.2 1.2v3.7c0 .6-.4.9-1 .9H35v1.6l7.1 4.3c.6.4.8.9.8 1.5v1.4L32.9 57.5 32 60.5l-.9-3-10 2.3v-1.4c0-.6.2-1.1.8-1.5l7.1-4.3V51h-4.5c-.6 0-1-.3-1-.9v-3.7c0-.7.3-1.2 1.2-1.2l3 .1L29 45V33.7L6.9 39.2c-.4-1.7.1-2.7 1.5-3.6L29 23V10.9c0-3.8.9-7.4 3-7.4Z" />
  );
}

function Helicopter() {
  return (
    <>
      <circle cx="32" cy="25" r="21.5" fill="currentColor" fillOpacity="0.07" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2.5 2.5" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M32 25 51.6 17.9" />
        <path d="M32 25 39.1 44.6" />
        <path d="M32 25 12.4 32.1" />
        <path d="M32 25 24.9 5.4" />
      </g>
      <ellipse cx="32" cy="27" rx="6.6" ry="11.5" />
      <rect x="30.8" y="37" width="2.4" height="20" rx="1" />
      <rect x="25.5" y="49" width="13" height="2.4" rx="1.1" />
      <rect x="33.6" y="53" width="1.6" height="9" rx="0.8" />
      <circle cx="32" cy="25" r="2.2" fill="var(--color-surface, #fff)" />
    </>
  );
}

function Turboprop() {
  return (
    <>
      <path d="M32 4.5c2 0 3 3.3 3 7.3V24l23.8 1.2c1.1.1 1.7.8 1.7 1.9v1.4c0 1.1-.6 1.8-1.7 1.9L35 31.6V49l7.7 1.6c.7.2 1 .6 1 1.3v1.8c0 .6-.4 1-1 1l-8.1-.5-1.7 4.6h-1.8l-1.7-4.6-8.1.5c-.6 0-1-.4-1-1v-1.8c0-.7.3-1.1 1-1.3L29 49V31.6L5.2 30.4c-1.1-.1-1.7-.8-1.7-1.9v-1.4c0-1.1.6-1.8 1.7-1.9L29 24V11.8c0-4 1-7.3 3-7.3Z" />
      <path d="M17.4 18.5c0-1.3.7-2.3 1.6-2.3s1.6 1 1.6 2.3V33h-3.2V18.5ZM43.4 18.5c0-1.3.7-2.3 1.6-2.3s1.6 1 1.6 2.3V33h-3.2V18.5Z" />
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M13 15.6h12" />
        <path d="M39 15.6h12" />
      </g>
    </>
  );
}

function Piston() {
  return (
    <>
      <path d="M32 6.5c1.8 0 2.6 2.4 2.6 5.2V22l21.6 1.1c1 .1 1.6.7 1.6 1.7v2.6c0 1-.6 1.6-1.6 1.7l-21.6 1.1V49l6.8 1.5c.6.2.9.6.9 1.2v1.7c0 .6-.4.9-.9.9l-7.4-.4-1.4 4.6h-1.2l-1.4-4.6-7.4.4c-.5 0-.9-.3-.9-.9v-1.7c0-.6.3-1 .9-1.2l6.8-1.5V30.2L7.8 29.1c-1-.1-1.6-.7-1.6-1.7v-2.6c0-1 .6-1.6 1.6-1.7L29.4 22V11.7c0-2.8.8-5.2 2.6-5.2Z" />
      <path d="M25.5 4h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}
