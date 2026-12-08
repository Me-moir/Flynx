"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "./brand";

/**
 * How long after navigation starts the loader begins to fade, so the whole shine plays:
 * black, the logo lit as the shine passes, black again.
 * Kept in step with the boot-loader-sweep timing in globals.css.
 */
const MIN_VISIBLE_MS = 6000;
/** Matches the fade-out transition on .boot-loader. */
const FADE_MS = 800;

/**
 * Full-screen loading screen shown on a full page load: on a black canvas, a soft shine sweeps across
 * the FLYNX logo, and the logo shows only where the shine is. It starts and ends black, then the screen fades. Rendered on the server so it covers the
 * first paint, then fades out once the page has loaded. Client-side navigation never shows it again.
 */
export function BootLoader() {
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");

  useEffect(() => {
    let fadeTimer: number | undefined;
    let holdTimer: number | undefined;

    const finish = () => {
      const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
      holdTimer = window.setTimeout(() => {
        setPhase("leaving");
        fadeTimer = window.setTimeout(() => setPhase("gone"), FADE_MS);
      }, wait);
    };

    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });

    return () => {
      window.removeEventListener("load", finish);
      window.clearTimeout(holdTimer);
      window.clearTimeout(fadeTimer);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div className="boot-loader" data-leaving={phase === "leaving" || undefined} role="status" aria-label="Loading FLYNX">
      {/* The shine reveals the logo; a white copy lights the shine's core, so it reads as light. */}
      <div className="boot-loader-logo" aria-hidden>
        <LoaderLogo className="boot-loader-base" />
        <LoaderLogo className="boot-loader-core" />
      </div>
    </div>
  );
}

function LoaderLogo({ className }: { className: string }) {
  return (
    <div className={className}>
      <BrandMark className="size-28 md:size-36" />
      <span className="boot-loader-word font-wide text-2xl font-extrabold leading-none tracking-[0.45em] pl-[0.45em] md:text-3xl">
        FLYNX
      </span>
      <span className="boot-loader-tagline -mt-3 pl-[0.32em] text-[0.8125rem] font-medium tracking-[0.32em] md:text-sm">Private Aircraft Reservation</span>
    </div>
  );
}
