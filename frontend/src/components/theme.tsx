"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cx } from "./ui";

export type Theme = "night" | "day";

const KEY = "flynx-theme";
const listeners = new Set<() => void>();

function read(): Theme {
  return document.documentElement.dataset.theme === "night" ? "night" : "day";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Switches the theme for this browser, crossfading the page where view transitions are supported. */
export function setTheme(theme: Theme) {
  const apply = () => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
    listeners.forEach((l) => l());
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "startViewTransition" in document) document.startViewTransition(apply);
  else apply();
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "day");
}

/** Night and day switch for headers and the portal top bar. */
export function ThemeToggle({ className, onArt }: { className?: string; onArt?: boolean }) {
  const theme = useTheme();
  const next: Theme = theme === "night" ? "day" : "night";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={next === "day" ? "Switch to the day theme" : "Switch to the night theme"}
      title={next === "day" ? "Day theme" : "Night theme"}
      className={cx(
        "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
        onArt ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-ink-2 hover:bg-ink/[0.07] hover:text-ink",
        className,
      )}
    >
      {theme === "night" ? <Sun className="size-[1.1rem]" aria-hidden /> : <Moon className="size-[1.05rem]" aria-hidden />}
    </button>
  );
}
