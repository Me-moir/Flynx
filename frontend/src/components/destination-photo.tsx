import Image from "next/image";
import { placePhoto } from "@/lib/place-photos";
import { cx } from "./ui";

/**
 * A real photo of a destination, framed as a cabin window: the rounded shape repeats the FLYNX mark,
 * so a row of these reads as a cabin wall. Places without a photo get an empty sky-blue pane.
 */
export function DestinationPhoto({
  code,
  className,
  sizes = "(min-width: 1024px) 200px, 160px",
  alt = "",
  priority = false,
}: {
  code: string;
  className?: string;
  /** Rendered width, so the browser picks the right file size. */
  sizes?: string;
  /** Leave empty when a visible label next to the photo already names the place. */
  alt?: string;
  priority?: boolean;
}) {
  const photo = placePhoto(code);
  return (
    <div className={cx("relative aspect-[3/4] overflow-hidden rounded-[43%/32.5%] bg-[linear-gradient(180deg,#86bfe8,#2aa3b8)]", className)}>
      {photo && (
        <Image
          src={photo.src}
          alt={alt}
          sizes={sizes}
          placeholder="blur"
          priority={priority}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {/* window glass: darker at the rim, with a soft sheen across the top-left */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_60%,rgb(0_0_0/0.32)_100%)]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(135deg,rgb(255_255_255/0.16),transparent_35%)]" />
      <div aria-hidden className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/25" />
    </div>
  );
}
