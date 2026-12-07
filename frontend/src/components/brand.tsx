import Link from "next/link";
import { cx } from "./ui";

/** The FLYNX mark: a great-circle route between two airports, as drawn on a chart. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M5 24.5C9 12 20 6.5 27 7.5" fill="none" stroke="var(--color-magenta)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="5" cy="24.5" r="3.4" fill="var(--color-surface)" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="27" cy="7.5" r="3.4" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ href = "/", tone = "ink", suffix }: { href?: string; tone?: "ink" | "light"; suffix?: string }) {
  return (
    <Link
      href={href}
      className={cx("group inline-flex items-center gap-2", tone === "light" ? "text-white" : "text-ink")}
      aria-label={suffix ? `FLYNX ${suffix}` : "FLYNX home"}
    >
      <BrandMark className="size-7" />
      <span className="font-wide text-[1.35rem] font-black leading-none tracking-[0.02em]">FLYNX</span>
      {suffix && (
        <span className={cx("ml-1 border-l pl-2.5 text-[0.8125rem] font-bold leading-none", tone === "light" ? "border-white/30 text-white/80" : "border-rule-strong text-ink-2")}>
          {suffix}
        </span>
      )}
    </Link>
  );
}
