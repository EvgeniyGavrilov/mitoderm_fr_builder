import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const footerDictionary = {
  "footer.tagline": L(
    "Advanced exosome science and precision devices for skin and hair longevity — a complete professional ecosystem.",
    "Передовая наука экзосом и прецизионные устройства для долголетия кожи и волос — целостная профессиональная экосистема.",
    "מדע אקסוזומים מתקדם ומכשירים מדויקים לאריכות ימים של עור ושיער — אקוסיסטם מקצועי שלם.",
  ),
  "footer.lines": L("Product Lines", "Линейки", "קווי מוצר"),
  "footer.explore": L("Explore", "Разделы", "לגלות"),
  "footer.company": L("Company", "Компания", "החברה"),
  "footer.science": L("The Science", "Наука", "המדע"),
  "footer.philosophy": L("Philosophy", "Философия", "פילוסופיה"),
  "footer.contact": L("Contact", "Контакты", "צור קשר"),
  "footer.rights": L("All rights reserved.", "Все права защищены.", "כל הזכויות שמורות."),
  "footer.privacy": L("Privacy", "Конфиденциальность", "פרטיות"),
  "footer.terms": L("Terms", "Условия", "תנאים"),
  "footer.cookies": L("Cookies", "Cookies", "עוגיות"),
  "footer.accessibility": L(
    "Accessibility",
    "Доступность",
    "נגישות",
  ),
} satisfies Dictionary;

export type FooterKey = keyof typeof footerDictionary;
