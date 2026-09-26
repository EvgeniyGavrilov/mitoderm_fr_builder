import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const whyMitodermDictionary = {
  "why.index": L("02", "02", "02"),
  "why.kicker": L("Why Mitoderm", "Почему Mitoderm", "למה Mitoderm"),
  "why.title": L(
    "Built for professionals",
    "Создано для профессионалов",
    "נבנה עבור אנשי מקצוע",
  ),
  "why.1.title": L(
    "Clinical-grade actives",
    "Активы клинического уровня",
    "חומרים פעילים ברמה קלינית",
  ),
  "why.1.body": L(
    "Exosome technology paired with NAD+ and peptides for measurable cellular renewal.",
    "Технология экзосом в паре с NAD+ и пептидами для измеримого обновления клеток.",
    "טכנולוגיית אקסוזומים בשילוב NAD+ ופפטידים לחידוש תאי מדיד.",
  ),
  "why.2.title": L("Made for clinics", "Сделано для клиник", "נוצר עבור מרפאות"),
  "why.2.body": L(
    "Designed end-to-end for aesthetic practitioners — protocols, training and support.",
    "Продумано от начала до конца для эстетических специалистов — протоколы, обучение и поддержка.",
    "תוכנן מקצה לקצה עבור מטפלים אסתטיים — פרוטוקולים, הדרכה ותמיכה.",
  ),
  "why.3.title": L("Israeli R&D", "Израильские R&D", "מחקר ופיתוח ישראלי"),
  "why.3.body": L(
    "Developed and validated in Israel; trusted by clinics and partners across the region.",
    "Разработано и подтверждено в Израиле; клиники и партнёры региона доверяют нам.",
    "פותח ואומת בישראל; מרפאות ושותפים באזור סומכים עלינו.",
  ),
} satisfies Dictionary;

export type WhyMitodermKey = keyof typeof whyMitodermDictionary;
