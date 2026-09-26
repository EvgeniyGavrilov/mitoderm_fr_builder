import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const trustDictionary = {
  "trust.kicker": L("Proven Results", "Доказанный результат", "תוצאות מוכחות"),
  "trust.title": L(
    "Trusted by professionals, loved by skin",
    "Доверие профессионалов, любовь кожи",
    "זוכה לאמון המקצוענים ולאהבת העור",
  ),
  "trust.results.title": L("Real, visible change", "Реальный, видимый результат", "שינוי אמיתי ונראה לעין"),
  "trust.results.body": L(
    "Documented outcomes from professional Mitoderm protocols across skin tone, firmness and texture.",
    "Документированные результаты профессиональных протоколов Mitoderm: тон, упругость и текстура кожи.",
    "תוצאות מתועדות מפרוטוקולים מקצועיים של Mitoderm בגוון, מוצקות ומרקם העור.",
  ),
  "trust.disclaimer": L(
    "Individual results may vary. Images illustrate professional treatment outcomes.",
    "Индивидуальные результаты могут отличаться. Изображения иллюстрируют результаты профессиональных процедур.",
    "התוצאות עשויות להשתנות מאדם לאדם. התמונות ממחישות תוצאות טיפול מקצועי.",
  ),
  "trust.testimonials.title": L("What specialists say", "Что говорят специалисты", "מה אומרים המומחים"),
  "trust.certs.title": L("Standards & certifications", "Стандарты и сертификаты", "תקנים והסמכות"),
} satisfies Dictionary;

export type TrustKey = keyof typeof trustDictionary;
