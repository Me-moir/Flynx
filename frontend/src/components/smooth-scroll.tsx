"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";

/**
 * Eases mouse-wheel scrolling of the page with GSAP.
 *
 * The page keeps its native scroll position (no transformed wrapper like ScrollSmoother), so
 * sticky asides, the fixed header, dialogs and `window.scrollY` all behave as before. Only wheel
 * input is smoothed: keyboard, scrollbar dragging and touch stay native.
 *
 * The page scrolls natively when:
 * - the user prefers reduced motion
 * - a modal dialog is open
 * - the wheel is over an inner scrolling area (dropdown, modal body, sidebar nav)
 * - something else already handled the wheel (a map zooming, for example)
 * - the element under the pointer, or one of its parents, has `data-native-scroll`
 */
const DURATION = 0.9;
const EASE = "power3.out";
const LINE_HEIGHT = 16;

function hasScrollableAncestor(start: EventTarget | null) {
  let el = start instanceof Element ? start : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.hasAttribute("data-native-scroll")) return true;
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && el.scrollHeight > el.clientHeight) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const proxy = { y: window.scrollY };
    let target = window.scrollY;
    let tween: gsap.core.Tween | null = null;

    const stop = () => {
      tween?.kill();
      tween = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || reducedMotion.matches) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.querySelector("dialog[open]")) return;
      if (hasScrollableAncestor(e.target)) return;

      const unit = e.deltaMode === 1 ? LINE_HEIGHT : e.deltaMode === 2 ? window.innerHeight : 1;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;

      e.preventDefault();

      // Start from where the page really is unless a tween is still running, so anything that
      // moved the page in between (a link to an anchor, the scrollbar) is respected.
      if (!tween) {
        proxy.y = window.scrollY;
        target = window.scrollY;
      }
      target = gsap.utils.clamp(0, max, target + e.deltaY * unit);

      tween = gsap.to(proxy, {
        y: target,
        duration: DURATION,
        ease: EASE,
        overwrite: true,
        onUpdate: () => window.scrollTo(0, proxy.y),
        onComplete: () => {
          tween = null;
        },
      });
    };

    // Any other way of scrolling takes over immediately instead of fighting the tween.
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", stop);
    window.addEventListener("pointerdown", stop);
    window.addEventListener("touchstart", stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("touchstart", stop);
    };
    // Re-arm on navigation so a tween from the previous page never drags the new one.
  }, [pathname]);

  return null;
}
