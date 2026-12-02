import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const dictionary = {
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
  "trust.instagram.kicker": L("Instagram", "Instagram", "Instagram"),
  "trust.instagram.title": L("Live from our events", "С наших мероприятий", "מהאירועים שלנו"),
  "trust.instagram.previous": L("Previous events", "Предыдущие события", "אירועים קודמים"),
  "trust.instagram.next": L("Next events", "Следующие события", "אירועים הבאים"),
  "trust.instagram.london": L("London", "Лондон", "לונדון"),
  "trust.instagram.telAviv": L("Tel Aviv", "Тель-Авив", "תל אביב"),
  "trust.instagram.dubai": L("Dubai", "Дубай", "דובאי"),
  "trust.instagram.milan": L("Milan", "Милан", "מילאנו"),
  "trust.instagram.paris": L("Paris", "Париж", "פריז"),
  "trust.testimonials.title": L("What specialists say", "Что говорят специалисты", "מה אומרים המומחים"),
  "trust.certs.title": L("Standards & certifications", "Стандарты и сертификаты", "תקנים והסמכות"),
} satisfies Dictionary;

export type TrustKey = keyof typeof dictionary;
