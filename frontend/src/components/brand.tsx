import Link from "next/link";
import { useId } from "react";
import { cx } from "./ui";

/**
 * The FLYNX mark: a green and charcoal disc with a white "F" swept through it.
 * Drawn from the brand logo; the colours are fixed so it reads the same in both themes.
 */
export function BrandMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="455 40 830 830" className={className} aria-hidden>
      <defs>
        <clipPath id={`disc-${id}`}>
          <circle cx="864" cy="448" r="398" />
        </clipPath>
      </defs>
      <g clipPath={`url(#disc-${id})`}>
        <rect x="455" y="40" width="830" height="830" fill="#58595b" />
        <path fill="#2db674" d="M440 900V0H1300V207H875C790 207 700 260 665 345L450 900Z" />
        <path
          fill="#fff"
          d="M530 663 665 345C700 260 790 207 875 207H1300V275C1230 340 1170 360 1115 360H870C845 360 820 375 808 400L775 478H1165C1135 545 1070 593 995 593H775C745 593 720 610 707 635L620 845H400Z"
        />
      </g>
      <path
        fill="#414143"
        d="M775 478 808 400C820 375 845 360 870 360H1115C1170 360 1230 340 1275 275C1255 340 1190 410 1110 410H915C885 410 860 425 850 450L838 478Z"
      />
      <path
        fill="#414143"
        d="M620 845 707 635C720 610 745 593 775 593H995C1070 593 1135 545 1165 478C1165 570 1090 642 1005 642H820C790 642 760 660 748 690L697 808C680 830 650 845 620 845Z"
      />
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
      <BrandMark className="size-8 transition-transform duration-500 ease-out group-hover:-rotate-6" />
      <span className="font-wide text-[1.05rem] font-extrabold leading-none tracking-[0.3em] text-brand">FLYNX</span>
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
