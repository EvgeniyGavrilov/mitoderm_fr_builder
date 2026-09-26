import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";
import vtech from "@imports/12.png";
import vtechBox from "@imports/45.png";
import exocell from "@imports/Screenshot_2026-03-06_at_18.37.00.png";
import exotech from "@imports/Gel_Packege2.png";
import exonad from "@imports/NAD_.png";
import exosignalHair from "@imports/Exosignal_Hair_photo.png";
import exosignalSpray from "@imports/55.png";
import mitoscan from "@imports/Big_Size_RGB.png";
import mitopen from "@imports/Mitopen_2.png";
import bioRenewBox from "@imports/4141-1.png";
import bioRenewBottle from "@imports/Gemini_Generated_Image_km7ukykm7ukykm7u.png";
import bioDefenseBox from "@imports/4142-1.png";
import bioDefenseBottle from "@imports/Gemini_Generated_Image_hezemxhezemxheze.png";
import bioMicroBoostBox from "@imports/4143-1.png";
import dermaRecoveryBox from "@imports/4144.png";
import dermaRecoveryJar from "@imports/Gemini_Generated_Image_k69ccnk69ccnk69c.png";

export type LineId = "face" | "hair" | "biospicules" | "peeling" | "devices" | "liposomes";

export type ProductLine = {
  id: LineId;
  name: KeyedLocalized;
  kicker: KeyedLocalized;
  description: KeyedLocalized;
  /**
   * Line wordmark as it appears on the printed line posters: a bold gold prefix
   * followed by a lighter remainder, e.g. "EXO" + "SIGNAL".
   */
  wordmark: { gold: string; rest: string };
  /** Short line promise shown under the wordmark. */
  slogan: KeyedLocalized;
  /**
   * Optional treatment journey rendered on the vertical axis between two
   * products, e.g. Professional protocol → Clinic → Home care.
   */
  journey?: KeyedLocalized[];
  /** Wide-tracked caption closing the line section. */
  footnote: KeyedLocalized;
  comingSoon?: boolean;
};

export const productLines: ProductLine[] = [
  {
    id: "face",
    name: dataText("data.products.productLines.face.name"),
    kicker: dataText("data.products.productLines.face.kicker"),
    description: dataText("data.products.productLines.face.description"),
    wordmark: { gold: "V-TECH", rest: " FACE" },
    slogan: dataText("data.products.productLines.face.slogan"),
    footnote: dataText("data.products.productLines.face.footnote"),
  },
  {
    id: "hair",
    name: dataText("data.products.productLines.hair.name"),
    kicker: dataText("data.products.productLines.hair.kicker"),
    description: dataText("data.products.productLines.hair.description"),
    wordmark: { gold: "EXO", rest: "SIGNAL HAIR" },
    slogan: dataText("data.products.productLines.hair.slogan"),
    journey: [
      dataText("data.products.productLines.hair.journey.0"),
      dataText("data.products.productLines.hair.journey.1"),
      dataText("data.products.productLines.hair.journey.2"),
    ],
    footnote: dataText("data.products.productLines.hair.footnote"),
  },
  {
    id: "peeling",
    name: dataText("data.products.productLines.peeling.name"),
    kicker: dataText("data.products.productLines.peeling.kicker"),
    description: dataText("data.products.productLines.peeling.description"),
    wordmark: { gold: "EXO", rest: "NAD" },
    slogan: dataText("data.products.productLines.peeling.slogan"),
    footnote: dataText("data.products.productLines.peeling.footnote"),
  },
  {
    id: "devices",
    name: dataText("data.products.productLines.devices.name"),
    kicker: dataText("data.products.productLines.devices.kicker"),
    description: dataText("data.products.productLines.devices.description"),
    wordmark: { gold: "MITO", rest: " DEVICES" },
    slogan: dataText("data.products.productLines.devices.slogan"),
    journey: [
      dataText("data.products.productLines.devices.journey.0"),
      dataText("data.products.productLines.devices.journey.1"),
      dataText("data.products.productLines.devices.journey.2"),
    ],
    footnote: dataText("data.products.productLines.devices.footnote"),
  },
  {
    id: "biospicules",
    name: dataText("data.products.productLines.biospicules.name"),
    kicker: dataText("data.products.productLines.biospicules.kicker"),
    description: dataText("data.products.productLines.biospicules.description"),
    wordmark: { gold: "BIO", rest: "SPICULE" },
    slogan: dataText("data.products.productLines.biospicules.slogan"),
    journey: [
      dataText("data.products.productLines.biospicules.journey.0"),
      dataText("data.products.productLines.biospicules.journey.1"),
      dataText("data.products.productLines.biospicules.journey.2"),
    ],
    footnote: dataText("data.products.productLines.biospicules.footnote"),
  },
  {
    id: "liposomes",
    name: dataText("data.products.productLines.liposomes.name"),
    kicker: dataText("data.products.productLines.liposomes.kicker"),
    description: dataText("data.products.productLines.liposomes.description"),
    wordmark: { gold: "LIPO", rest: "SOMES" },
    slogan: dataText("data.products.productLines.liposomes.slogan"),
    footnote: dataText("data.products.productLines.liposomes.footnote"),
    comingSoon: true,
  },
];

export type Product = {
  id: string;
  name: string; // brand name — identical across languages
  subtitle: KeyedLocalized;
  line: LineId;
  /** Who applies it: in the clinic by a professional, or by the client at home. */
  use: "professional" | "home";
  tagline: KeyedLocalized;
  description: KeyedLocalized;
  highlights: KeyedLocalized[];
  image?: string;
  surface: "dark" | "light" | "gold";
  badge?: KeyedLocalized;
  /**
   * Bold gold prefix of the product name on the line posters, e.g. "EXO" in
   * "EXOSIGNAL HAIR". Must be a prefix of `name`.
   */
  namePrefix?: string;
  /** CSS variable overriding the name colour, e.g. Exocell Mask's teal. */
  accent?: string;
  /** Strengths of one and the same product, shown as pills under the tagline. */
  variants?: { label: string; note: KeyedLocalized }[];
  /**
   * Additional views for the product page — typically the carton first (used as
   * `image`) followed by the bottle or jar itself.
   */
  images?: string[];
};

export const products: Product[] = [
  {
    id: "v-tech-system",
    name: "V-Tech System",
    namePrefix: "V",
    line: "face",
    use: "professional",
    subtitle: dataText("data.products.products.v-tech-system.subtitle"),
    tagline: dataText("data.products.products.v-tech-system.tagline"),
    description: dataText("data.products.products.v-tech-system.description"),
    highlights: [
      dataText("data.products.products.v-tech-system.highlights.0"),
      dataText("data.products.products.v-tech-system.highlights.1"),
      dataText("data.products.products.v-tech-system.highlights.2"),
    ],
    image: vtech,
    images: [vtech, vtechBox],
    surface: "dark",
    badge: dataText("data.products.products.v-tech-system.badge"),
  },
  {
    id: "exocell-mask",
    name: "Exocell Mask",
    namePrefix: "Exo",
    accent: "var(--mito-teal)",
    line: "face",
    use: "professional",
    subtitle: dataText("data.products.products.exocell-mask.subtitle"),
    tagline: dataText("data.products.products.exocell-mask.tagline"),
    description: dataText("data.products.products.exocell-mask.description"),
    highlights: [
      dataText("data.products.products.exocell-mask.highlights.0"),
      dataText("data.products.products.exocell-mask.highlights.1"),
      dataText("data.products.products.exocell-mask.highlights.2"),
    ],
    image: exocell,
    surface: "light",
  },
  {
    id: "exotech-gel",
    name: "Exotech Gel",
    namePrefix: "Exo",
    line: "face",
    use: "home",
    subtitle: dataText("data.products.products.exotech-gel.subtitle"),
    tagline: dataText("data.products.products.exotech-gel.tagline"),
    description: dataText("data.products.products.exotech-gel.description"),
    highlights: [
      dataText("data.products.products.exotech-gel.highlights.0"),
      dataText("data.products.products.exotech-gel.highlights.1"),
      dataText("data.products.products.exotech-gel.highlights.2"),
    ],
    image: exotech,
    surface: "light",
  },
  {
    id: "exosignal-hair",
    name: "Exosignal Hair",
    namePrefix: "Exo",
    line: "hair",
    use: "professional",
    subtitle: dataText("data.products.products.exosignal-hair.subtitle"),
    tagline: dataText("data.products.products.exosignal-hair.tagline"),
    description: dataText("data.products.products.exosignal-hair.description"),
    highlights: [
      dataText("data.products.products.exosignal-hair.highlights.0"),
      dataText("data.products.products.exosignal-hair.highlights.1"),
      dataText("data.products.products.exosignal-hair.highlights.2"),
    ],
    image: exosignalHair,
    surface: "dark",
  },
  {
    id: "exosignal-spray",
    name: "Exosignal Spray Home",
    namePrefix: "Exo",
    line: "hair",
    use: "home",
    subtitle: dataText("data.products.products.exosignal-spray.subtitle"),
    tagline: dataText("data.products.products.exosignal-spray.tagline"),
    description: dataText("data.products.products.exosignal-spray.description"),
    highlights: [
      dataText("data.products.products.exosignal-spray.highlights.0"),
      dataText("data.products.products.exosignal-spray.highlights.1"),
      dataText("data.products.products.exosignal-spray.highlights.2"),
    ],
    image: exosignalSpray,
    surface: "dark",
  },
  {
    id: "exonad",
    name: "Exonad",
    namePrefix: "Exo",
    line: "peeling",
    use: "professional",
    subtitle: dataText("data.products.products.exonad.subtitle"),
    tagline: dataText("data.products.products.exonad.tagline"),
    description: dataText("data.products.products.exonad.description"),
    highlights: [
      dataText("data.products.products.exonad.highlights.0"),
      dataText("data.products.products.exonad.highlights.1"),
      dataText("data.products.products.exonad.highlights.2"),
    ],
    image: exonad,
    surface: "gold",
    badge: dataText("data.products.products.exonad.badge"),
  },
  {
    id: "mitoscan",
    name: "Mitoscan",
    namePrefix: "Mito",
    line: "devices",
    use: "professional",
    subtitle: dataText("data.products.products.mitoscan.subtitle"),
    tagline: dataText("data.products.products.mitoscan.tagline"),
    description: dataText("data.products.products.mitoscan.description"),
    highlights: [
      dataText("data.products.products.mitoscan.highlights.0"),
      dataText("data.products.products.mitoscan.highlights.1"),
      dataText("data.products.products.mitoscan.highlights.2"),
    ],
    image: mitoscan,
    surface: "dark",
    badge: dataText("data.products.products.mitoscan.badge"),
  },
  {
    id: "mitopen",
    name: "Mitopen",
    namePrefix: "Mito",
    line: "devices",
    use: "professional",
    subtitle: dataText("data.products.products.mitopen.subtitle"),
    tagline: dataText("data.products.products.mitopen.tagline"),
    description: dataText("data.products.products.mitopen.description"),
    highlights: [
      dataText("data.products.products.mitopen.highlights.0"),
      dataText("data.products.products.mitopen.highlights.1"),
      dataText("data.products.products.mitopen.highlights.2"),
    ],
    image: mitopen,
    surface: "gold",
  },
  {
    id: "biospicule-serum-renew",
    name: "Biospicule Serum Cell Renew 1.5%",
    namePrefix: "Bio",
    line: "biospicules",
    use: "home",
    subtitle: dataText("data.products.products.biospicule-serum-renew.subtitle"),
    tagline: dataText("data.products.products.biospicule-serum-renew.tagline"),
    description: dataText("data.products.products.biospicule-serum-renew.description"),
    highlights: [
      dataText("data.products.products.biospicule-serum-renew.highlights.0"),
      dataText("data.products.products.biospicule-serum-renew.highlights.1"),
      dataText("data.products.products.biospicule-serum-renew.highlights.2"),
    ],
    image: bioRenewBox,
    images: [bioRenewBox, bioRenewBottle],
    surface: "light",
    badge: dataText("data.products.products.biospicule-serum-renew.badge"),
  },
  {
    id: "biospicule-serum-defense",
    name: "Biospicule Serum Cellular Age Defense 2.5%",
    namePrefix: "Bio",
    line: "biospicules",
    use: "home",
    subtitle: dataText("data.products.products.biospicule-serum-defense.subtitle"),
    tagline: dataText("data.products.products.biospicule-serum-defense.tagline"),
    description: dataText("data.products.products.biospicule-serum-defense.description"),
    highlights: [
      dataText("data.products.products.biospicule-serum-defense.highlights.0"),
      dataText("data.products.products.biospicule-serum-defense.highlights.1"),
      dataText("data.products.products.biospicule-serum-defense.highlights.2"),
    ],
    image: bioDefenseBox,
    images: [bioDefenseBox, bioDefenseBottle],
    surface: "light",
  },
  {
    id: "spicule-serum-micro-boost",
    name: "Spicule Serum Micro Boost 10%",
    namePrefix: "Spicule",
    line: "biospicules",
    use: "professional",
    subtitle: dataText("data.products.products.spicule-serum-micro-boost.subtitle"),
    tagline: dataText("data.products.products.spicule-serum-micro-boost.tagline"),
    description: dataText("data.products.products.spicule-serum-micro-boost.description"),
    highlights: [
      dataText("data.products.products.spicule-serum-micro-boost.highlights.0"),
      dataText("data.products.products.spicule-serum-micro-boost.highlights.1"),
      dataText("data.products.products.spicule-serum-micro-boost.highlights.2"),
    ],
    image: bioMicroBoostBox,
    images: [bioMicroBoostBox],
    surface: "light",
    badge: dataText("data.products.products.spicule-serum-micro-boost.badge"),
  },
  {
    id: "derma-recovery-cream",
    name: "Derma Recovery Cream",
    namePrefix: "Derma",
    line: "biospicules",
    use: "home",
    subtitle: dataText("data.products.products.derma-recovery-cream.subtitle"),
    tagline: dataText("data.products.products.derma-recovery-cream.tagline"),
    description: dataText("data.products.products.derma-recovery-cream.description"),
    highlights: [
      dataText("data.products.products.derma-recovery-cream.highlights.0"),
      dataText("data.products.products.derma-recovery-cream.highlights.1"),
      dataText("data.products.products.derma-recovery-cream.highlights.2"),
    ],
    image: dermaRecoveryBox,
    images: [dermaRecoveryBox, dermaRecoveryJar],
    surface: "light",
  },
];

export function productsByLine(line: LineId) {
  return products.filter((p) => p.line === line);
}

export function splitByUse(list: Product[]) {
  return {
    professional: list.filter((p) => p.use === "professional"),
    home: list.filter((p) => p.use === "home"),
  };
}
