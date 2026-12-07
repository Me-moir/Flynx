import Link from "next/link";
import type { Reward } from "@/lib/types";

/**
 * A points entry's description with its booking reference linked. Descriptions usually name the
 * booking already ("Completed flight QEBK3X"), so the reference inside the text becomes the link;
 * otherwise the link is added at the end.
 */
export function RewardDescription({ reward: r, href, fallback }: { reward: Reward; href: (reservationId: string) => string; fallback?: string }) {
  const text = r.description ?? fallback ?? "";
  if (!r.reservationId || !r.bookingRef) return <>{text}</>;
  const link = (key: string) => (
    <Link key={key} href={href(r.reservationId!)} className="code font-semibold text-blue hover:underline">
      {r.bookingRef}
    </Link>
  );
  if (!text.includes(r.bookingRef))
    return (
      <>
        {text} {link("ref")}
      </>
    );
  const parts = text.split(r.bookingRef);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && link(`ref-${i}`)}
        </span>
      ))}
    </>
  );
}
