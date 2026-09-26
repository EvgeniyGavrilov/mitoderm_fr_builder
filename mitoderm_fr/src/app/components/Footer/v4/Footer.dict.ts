import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const footerDictionary = {
  "footer.tagline": L(
    "Advanced exosome science and precision devices for skin and hair longevity — a complete professional ecosystem.",
    "Передовая наука экзосом и прецизионные устройства для долголетия кожи и волос — целостная профессиональная экосистема.",
    "מדע אקסוזומים מתקדם ומכשור מדויק לשמירה על חיוניות העור והשיער לאורך זמן — מעטפת מקצועית שלמה.",
  ),
  "footer.lines": L("Product Lines", "Линейки", "סדרות המוצרים"),
  "footer.explore": L("Explore", "Разделы", "מידע נוסף"),
  "footer.company": L("Company", "Компания", "על החברה"),
  "footer.science": L("The Science", "Наука", "המדע"),
  "footer.philosophy": L("Philosophy", "Философия", "הגישה שלנו"),
  "footer.contact": L("Contact", "Контакты", "יצירת קשר"),
  "footer.rights": L("All rights reserved.", "Все права защищены.", "כל הזכויות שמורות."),
  "footer.privacy": L("Privacy", "Конфиденциальность", "מדיניות פרטיות"),
  "footer.terms": L("Terms", "Условия", "תנאי שימוש"),
  "footer.cookies": L("Cookies", "Cookies", "מדיניות עוגיות"),
  "footer.accessibility": L(
    "Accessibility",
    "Доступность",
    "הצהרת נגישות",
  ),
} satisfies Dictionary;

export type FooterKey = keyof typeof footerDictionary;
