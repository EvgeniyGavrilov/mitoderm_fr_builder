import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const journalDictionary = {
  "journal.kicker": L("The Journal", "Журнал", "המגזין"),
  "journal.title": L(
    "Knowledge for the modern aesthetician",
    "Знания для современного косметолога",
    "ידע לקוסמטיקאי המודרני",
  ),
  "journal.intro": L(
    "Evidence-based articles, protocols and business insight written for cosmetologists who want to lead with science and grow their practice.",
    "Научно обоснованные статьи, протоколы и бизнес-инсайты для косметологов, которые хотят опираться на науку и развивать практику.",
    "מאמרים מבוססי ראיות, פרוטוקולים ותובנות עסקיות לקוסמטיקאים שרוצים להוביל עם מדע ולפתח את הקליניקה.",
  ),
  "journal.featured": L("Featured", "Главное", "מומלץ"),
  "journal.readtime": L("min read", "мин чтения", "דק' קריאה"),
  "journal.cat.all": L("All", "Все", "הכול"),
  "journal.cat.science": L("Exosome Science", "Наука экзосом", "מדע אקסוזומים"),
  "journal.cat.protocols": L("Protocols", "Протоколы", "פרוטוקולים"),
  "journal.cat.business": L("Business", "Бизнес", "עסקים"),
  "journal.cat.longevity": L("Skin Longevity", "Долголетие кожи", "אריכות ימים לעור"),
} satisfies Dictionary;

export type JournalKey = keyof typeof journalDictionary;