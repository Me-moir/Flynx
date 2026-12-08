import type { StaticImageData } from "next/image";
import bag from "@/assets/places/bag.jpg";
import eni from "@/assets/places/eni.jpg";
import hero from "@/assets/places/hero.jpg";
import iao from "@/assets/places/iao.jpg";
import mph from "@/assets/places/mph.jpg";
import tag from "@/assets/places/tag.jpg";
import usu from "@/assets/places/usu.jpg";

/**
 * Real photographs of the places FLYNX flies to, all from Wikimedia Commons under free licences.
 * Every licence here asks for credit, so each photo carries its author and licence; the /credits
 * page lists them all. The window photos are cropped to portrait, which counts as an adaptation.
 */
export interface PlacePhoto {
  src: StaticImageData;
  /** What the photo shows, for alt text and captions. */
  place: string;
  author: string;
  license: string;
  licenseUrl: string;
  /** The file's page on Wikimedia Commons. */
  source: string;
  cropped: boolean;
}

export const PLACE_PHOTOS: Record<string, PlacePhoto> = {
  ENI: {
    src: eni,
    place: "A lagoon between limestone cliffs in Bacuit Bay, El Nido, Palawan",
    author: "Vyacheslav Argenberg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Island_lagoon_in_Bacuit_Bay,_El_Nido,_Palawan,_Philippines.jpg",
    cropped: true,
  },
  USU: {
    src: usu,
    place: "Kayangan Lake viewpoint on Coron Island, Palawan",
    author: "Lyndon Aguila",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Kayangan_Lake,_Coron_Island.jpg",
    cropped: true,
  },
  MPH: {
    src: mph,
    place: "A nipa sunshade on White Beach, Boracay",
    author: "Angelo Juan Ramos",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    source: "https://commons.wikimedia.org/wiki/File:Boracay_White_Beach_in_day_(985286231).jpg",
    cropped: true,
  },
  IAO: {
    src: iao,
    place: "The Cloud 9 boardwalk at sunset, Siargao",
    author: "Billy Palatino",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Cloud_8,_Siargao_Island.jpg",
    cropped: true,
  },
  TAG: {
    src: tag,
    place: "The Chocolate Hills of Bohol",
    author: "Vyacheslav Argenberg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Bohol_Hills,_Chocolate_Hills,_Philippines.jpg",
    cropped: true,
  },
  BAG: {
    src: bag,
    place: "The Benguet mountains from Mines View Park, Baguio",
    author: "Patrick Roque",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Benguet_mountains_-_view_from_Mines_View_Park_(Baguio,_Benguet)(2018-02-25).jpg",
    cropped: true,
  },
};

/** The landing page banner: an AI-generated stock image, not a Wikimedia photo. */
export const HERO_PHOTO: PlacePhoto = {
  src: hero,
  place: "A private jet under the night sky (AI-generated image)",
  author: "StockCake",
  license: "CC0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  source: "https://stockcake.com/i/nighttime-jet-takeoff_1170930_671492",
  cropped: false,
};

export function placePhoto(code: string): PlacePhoto | undefined {
  return PLACE_PHOTOS[code.toUpperCase()];
}
