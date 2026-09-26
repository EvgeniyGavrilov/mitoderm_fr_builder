import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const articleDetailDictionary = {
  "journal.featuredin": L(
    "Featured in this protocol",
    "В этом протоколе",
    "מוצרים בפרוטוקול הזה",
  ),
  "journal.continue": L("Continue reading", "Читать далее", "המשיכו לקרוא"),
  "journal.cta.title": L(
    "Bring this protocol into your clinic",
    "Внедрите этот протокол в своей клинике",
    "הביאו את הפרוטוקול הזה למרפאה שלכם",
  ),
  "journal.cta.body": L(
    "Request the full protocol sheet, training dates and professional pricing from our clinical team.",
    "Запросите полный протокол, даты обучения и профессиональные цены у нашей клинической команды.",
    "בקשו את דף הפרוטוקול המלא, מועדי הדרכה ומחירון מקצועי מהצוות הקליני שלנו.",
  ),
  "journal.back": L("Back to journal", "Назад в журнал", "חזרה למגזין"),
} satisfies Dictionary;

export type ArticleDetailKey = keyof typeof articleDetailDictionary;
