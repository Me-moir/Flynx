import aw139 from "@/assets/aircraft/aw139.jpg";
import bell505 from "@/assets/aircraft/bell-505.jpg";
import challenger350 from "@/assets/aircraft/challenger-350.jpg";
import citationCj4 from "@/assets/aircraft/citation-cj4.jpg";
import g650er from "@/assets/aircraft/g650er.jpg";
import grandCaravanEx from "@/assets/aircraft/grand-caravan-ex.jpg";
import h125 from "@/assets/aircraft/h125.jpg";
import hondajet from "@/assets/aircraft/hondajet.jpg";
import kingAir350i from "@/assets/aircraft/king-air-350i.jpg";
import pc12Ngx from "@/assets/aircraft/pc12-ngx.jpg";
import phenom300e from "@/assets/aircraft/phenom-300e.jpg";
import r66 from "@/assets/aircraft/r66.jpg";
import s76 from "@/assets/aircraft/s76.jpg";
import type { PlacePhoto } from "./place-photos";

/**
 * Real photographs of the aircraft models on FLYNX, all from Wikimedia Commons under free licences
 * (credited on the /credits page). They show other owners' aircraft of the same model, not the
 * aircraft listed here. An operator's own photo, when they add one, is shown instead.
 */
const BY_MODEL: [RegExp, PlacePhoto][] = [
  [
    /g ?650/,
    {
      src: g650er,
      place: "A Gulfstream G650ER at Monmouth Executive Airport, New Jersey",
      author: "Szeremeta",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Gulfstream_G650ER_N522MH_at_Monmouth_Executive_Airport,_August_2025.jpg",
      cropped: false,
    },
  ],
  [
    /challenger ?3[05]0/,
    {
      src: challenger350,
      place: "A Bombardier Challenger 350",
      author: "Acroterion",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Bombardier_Challenger_350_N1980Z.jpg",
      cropped: false,
    },
  ],
  [
    /phenom ?300/,
    {
      src: phenom300e,
      place: "An Embraer Phenom 300E at Frederick Municipal Airport, Maryland",
      author: "Acroterion",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Embraer_Phenom_300E_N54LA_FDK_MD1.jpg",
      cropped: false,
    },
  ],
  [
    /honda ?jet|ha-?420/,
    {
      src: hondajet,
      place: "A HondaJet Elite S",
      author: "ZLEA",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Honda_HA-420_HondaJet_Elite_S_(N31HP,_cn_42000225)_(4-12-2024).jpg",
      cropped: false,
    },
  ],
  [
    /cj ?4|525c/,
    {
      src: citationCj4,
      place: "A Cessna Citation CJ4 at Frederick Municipal Airport, Maryland",
      author: "Acroterion",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Cessna_Citation_CJ4_525C_N194ME_FDK_MD1.jpg",
      cropped: false,
    },
  ],
  [
    /h ?125|as ?350|ecureuil|écureuil/,
    {
      src: h125,
      place: "An Airbus H125",
      author: "U.S. Geological Survey",
      license: "Public domain",
      licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      source: "https://commons.wikimedia.org/wiki/File:Airbus_Helicopters_H125_-_3.jpg",
      cropped: false,
    },
  ],
  [
    /bell ?505|jet ?ranger ?x/,
    {
      src: bell505,
      place: "A Bell 505 Jet Ranger X",
      author: "Mpcaissy",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Bell_505_Jet_Ranger_X_(cropped).jpg",
      cropped: false,
    },
  ],
  [
    /r ?66/,
    {
      src: r66,
      place: "A Robinson R66 Turbine",
      author: "James from Cheltenham, Gloucestershire",
      license: "CC BY-SA 2.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
      source: "https://commons.wikimedia.org/wiki/File:G-HKCC_Robinson_R66_Helicopter_(25199559199).jpg",
      cropped: false,
    },
  ],
  [
    /aw ?139/,
    {
      src: aw139,
      place: "A Leonardo AW139 on a helipad in the Faroe Islands",
      author: "kallerna",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Atlantic_Airways_AgustaWestland_AW139.jpg",
      cropped: false,
    },
  ],
  [
    /s-?76/,
    {
      src: s76,
      place: "A Sikorsky S-76 at Westchester County Airport, New York (an earlier version of the S-76D)",
      author: "Dave Montiverdi",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:N780P_-_KHPN.jpg",
      cropped: false,
    },
  ],
  [
    /pc-? ?12/,
    {
      src: pc12Ngx,
      place: "A Pilatus PC-12 NGX at the 2025 Australian International Airshow",
      author: "Bidgee",
      license: "CC BY-SA 3.0 AU",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/au/deed.en",
      source: "https://commons.wikimedia.org/wiki/File:Zauner_Aviation_(VH-FGM)_Pilatus_PC-12_NGX_at_the_2025_Australian_International_Airshow.jpg",
      cropped: false,
    },
  ],
  [
    /king ?air ?350|b300/,
    {
      src: kingAir350i,
      place: "A Beechcraft King Air 350i at the MAKS 2011 air show",
      author: "Elen Schurova",
      license: "CC BY-SA 2.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
      source: "https://commons.wikimedia.org/wiki/File:Hawker_Beechcraft_King_Air_350i,_MAKS_2011.jpg",
      cropped: false,
    },
  ],
  [
    /caravan/,
    {
      src: grandCaravanEx,
      place: "A Cessna Grand Caravan EX at Wagga Wagga Airport, New South Wales",
      author: "Bidgee",
      license: "CC BY-SA 3.0 AU",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/au/deed.en",
      source: "https://commons.wikimedia.org/wiki/File:Textron_Aviation_Inc_(N673EX)_Cessna_208B_Grand_Caravan_EX_taxiing_at_Wagga_Wagga_Airport.jpg",
      cropped: false,
    },
  ],
];

export const AIRCRAFT_PHOTOS: PlacePhoto[] = BY_MODEL.map(([, photo]) => photo);

/** The photo of this model, or undefined when FLYNX has none (the illustration is shown then). */
export function aircraftPhoto(model: string): PlacePhoto | undefined {
  const m = model.toLowerCase();
  return BY_MODEL.find(([pattern]) => pattern.test(m))?.[1];
}

/** Photos the landing page uses to stand for each kind of aircraft. */
export const CATEGORY_PHOTOS = {
  JET: g650er,
  HELICOPTER: aw139,
} as const;

/** The landing page's panel for operators. */
export const OPERATOR_PHOTO = challenger350;
