import type { Metadata } from "next";
import Image from "next/image";
import { Container, PageHeader } from "@/components/ui";
import { AIRCRAFT_PHOTOS } from "@/lib/aircraft-photos";
import { HERO_PHOTO, PLACE_PHOTOS } from "@/lib/place-photos";

export const metadata: Metadata = { title: "Photo credits | FLYNX" };

const photos = [HERO_PHOTO, ...AIRCRAFT_PHOTOS, ...Object.values(PLACE_PHOTOS)];

export default function CreditsPage() {
  return (
    <Container narrow>
      <PageHeader
        title="Photo credits"
        description="The photos on this site come from Wikimedia Commons and are used under their Creative Commons licences or are in the public domain. The aircraft photos show other owners' aircraft of the same models as the FLYNX fleet. Thank you to the photographers."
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
      <p className="mt-6 text-sm text-ink-2">
        The traveller portraits on the home page are placeholder stock photos from Unsplash, used under the{" "}
        <a href="https://unsplash.com/license" className="text-blue hover:underline" rel="license noreferrer" target="_blank">
          Unsplash License
        </a>
        . They do not show FLYNX customers.
      </p>
    </Container>
  );
}
