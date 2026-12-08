import Link from "next/link";
import { cx } from "./ui";

/**
 * The FLYNX mark: four leaf-shaped blocks stepping down into an "F", the lower two joined by a short link.
 * Traced from the brand logo. The two tones come from --logo-deep and --logo-sea, so night mode lifts them
 * to brighter blues that still read on a dark canvas. `mono` draws it in the current text colour instead,
 * for artwork and cards where the brand blues would sink into the background.
 */
export function BrandMark({ className, mono = false }: { className?: string; mono?: boolean }) {
  const deep = mono ? "currentColor" : "var(--logo-deep, #153371)";
  const sea = mono ? "currentColor" : "var(--logo-sea, #3e77b6)";
  return (
    <svg viewBox="250 207 500 500" className={className} aria-hidden>
      <g fill={deep}>
        <path d="M437 240H690A54 54 0 0 1 744 294V348H491A54 54 0 0 1 437 294Z" />
        <path d="M256 348H383A54 54 0 0 1 437 402V457H310A54 54 0 0 1 256 403Z" />
      </g>
      <g fill={sea} opacity={mono ? 0.72 : undefined}>
        <path d="M437 457H563A54 54 0 0 1 617 511V566H491A54 54 0 0 1 437 512Z" />
        <path d="M296 675V620A54 54 0 0 1 350 566H437V621A54 54 0 0 1 383 675Z" />
        <path d="M410 572 452 530" stroke={sea} strokeWidth="16" />
      </g>
    </svg>
  );
}

export function Wordmark({
  href = "/",
  tone = "ink",
  suffix,
  className,
}: {
  href?: string;
  tone?: "ink" | "light";
  suffix?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cx("group inline-flex shrink-0 items-center gap-2", tone === "light" ? "text-white" : "text-ink", className)}
      aria-label={suffix ? `FLYNX ${suffix}` : "FLYNX home"}
    >
      <BrandMark mono={tone === "light"} className="size-8 transition-transform duration-500 ease-out group-hover:-translate-y-0.5" />
      <span
        className={cx(
          "font-wide text-[1.05rem] font-extrabold leading-none tracking-[0.3em]",
          tone === "light" ? "text-white" : "brand-wordmark",
        )}
      >
        FLYNX
      </span>
      {suffix && (
        <span
          className={cx(
            "ml-1 rounded-full border px-2 py-0.5 text-[0.72rem] font-medium leading-none tracking-normal",
            tone === "light" ? "border-white/25 text-white/80" : "border-rule-strong text-ink-2",
          )}
        >
          {suffix}
        </span>
      )}
    </Link>
  );
}
