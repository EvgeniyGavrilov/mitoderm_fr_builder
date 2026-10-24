import type { Dictionary } from "@i18n/dictionary";
import { L } from "@i18n/localized";

export const dictionary = {
  "MyNewComponent1.eyebrow": L("MITODERM · THE ART OF CARE", "MITODERM · ИСКУССТВО УХОДА", "MITODERM · אמנות הטיפוח"),
  "MyNewComponent1.title": L("Beauty in a new dimension", "Красота в новом измерении", "יופי בממד חדש"),
  "MyNewComponent1.description": L(
    "A thoughtful approach. Refined details. Discover the world of Mitoderm, where science meets the art of care.",
    "Продуманный подход. Совершенство деталей. Откройте мир Mitoderm, где наука встречается с искусством ухода.",
    "גישה מחושבת. פרטים מוקפדים. גלו את העולם של Mitoderm, שבו המדע פוגש את אמנות הטיפוח.",
  ),
} satisfies Dictionary;
