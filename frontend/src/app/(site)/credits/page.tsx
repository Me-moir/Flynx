import type { Metadata } from "next";
import Image from "next/image";
import { Container, PageHeader } from "@/components/ui";
import { HERO_PHOTO, PLACE_PHOTOS } from "@/lib/place-photos";

export const metadata: Metadata = { title: "Photo credits | FLYNX" };

const photos = [HERO_PHOTO, ...Object.values(PLACE_PHOTOS)];

export default function CreditsPage() {
  return (
    <Container narrow>
      <PageHeader
        title="Photo credits"
        description="The photos of places on this site come from Wikimedia Commons and are used under their Creative Commons licences. Thank you to the photographers."
      />
      <ul className="divide-y divide-rule border-y border-rule">
        {photos.map((p) => (
          <li key={p.source} className="flex items-center gap-5 py-5">
            <Image src={p.src} alt="" sizes="96px" placeholder="blur" className="size-24 shrink-0 rounded-[18px] object-cover" />
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-ink">{p.place}</p>
              <p className="mt-1 text-ink-2">
                Photo by {p.author}, licensed under{" "}
                <a href={p.licenseUrl} className="text-blue hover:underline" rel="license noreferrer" target="_blank">
                  {p.license}
                </a>
                {p.cropped && ". Cropped for this site"}.
              </p>
              <a href={p.source} className="mt-1 inline-block text-blue hover:underline" rel="noreferrer" target="_blank">
                View the original on Wikimedia Commons
              </a>
            </div>
          </li>
        ))}
      </ul>
    </Container>
  );
}
