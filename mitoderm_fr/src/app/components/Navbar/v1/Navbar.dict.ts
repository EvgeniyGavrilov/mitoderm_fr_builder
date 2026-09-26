import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const navbarDictionary = {
  "nav.collection": L("Collection", "Коллекция", "קולקציה"),
  "nav.catalog": L("Catalog", "Каталог", "קטלוג"),
  "nav.specialists": L("Specialists", "Специалисты", "מומחים"),
  "nav.journal": L("Journal", "Журнал", "מגזין"),
  "nav.events": L("Events", "События", "אירועים"),
  "nav.partner": L("Become a Partner", "Стать партнёром", "להיות שותף"),
} satisfies Dictionary;

export type NavbarKey = keyof typeof navbarDictionary;
