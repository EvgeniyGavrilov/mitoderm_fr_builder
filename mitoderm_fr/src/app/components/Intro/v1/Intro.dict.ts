import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const introDictionary = {
  "hero.badge": L(
    "Exosome Science · Skin Longevity",
    "Наука экзосом · Долголетие кожи",
    "מדע האקסוזומים · אריכות ימים לעור",
  ),
  "hero.title1": L("The future of", "Будущее", "העתיד של"),
  "hero.title2": L("regeneration.", "регенерации.", "התחדשות."),
  "hero.desc": L(
    "Mitoderm unites advanced exosome technology with precision devices to renew skin and hair at the cellular level — a complete professional ecosystem for visible, lasting longevity.",
    "Mitoderm объединяет передовую технологию экзосом с прецизионными устройствами, обновляя кожу и волосы на клеточном уровне — целостная профессиональная экосистема для видимого и долгосрочного результата.",
    "Mitoderm משלבת טכנולוגיית אקסוזומים מתקדמת עם מכשירים מדויקים לחידוש העור והשיער ברמה התאית — אקוסיסטם מקצועי שלם לאריכות ימים נראית לעין.",
  ),
  "hero.cta1": L("Discover the Collection", "Смотреть коллекцию", "גלו את הקולקציה"),
  "hero.cta2": L("View Catalog", "Открыть каталог", "לצפייה בקטלוג"),
  "hero.explore": L(
    "Hover a product to explore it",
    "Наведите на средство, чтобы открыть его",
    "העבירו את העכבר על מוצר כדי לגלות אותו",
  ),
} satisfies Dictionary;

export type IntroKey = keyof typeof introDictionary;
