import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const productSpotlightDictionary = {
  "hero.imagealt": L(
    "The complete Mitoderm collection — devices, exosome treatments and peelings",
    "Полная коллекция Mitoderm — устройства, экзосомные средства и пилинги",
    "קולקציית Mitoderm המלאה — מכשירים, טיפולי אקסוזומים ופילינגים",
  ),
} satisfies Dictionary;

export type ProductSpotlightKey = keyof typeof productSpotlightDictionary;
