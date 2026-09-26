import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const scienceDictionary = {
  "science.kicker": L("The Science", "Наука", "המדע"),
  "science.title": L(
    "Engineered where biology meets technology",
    "Создано на стыке биологии и технологий",
    "נוצר במפגש שבין ביולוגיה לטכנולוגיה",
  ),
  "science.p1.title": L("Exosome Signaling", "Сигналинг экзосом", "איתות אקסוזומים"),
  "science.p1.body": L(
    "Bioactive messengers that instruct your cells to regenerate, repair and renew with remarkable precision.",
    "Биоактивные посредники, которые с поразительной точностью побуждают клетки к регенерации, восстановлению и обновлению.",
    "שליחים ביו-אקטיביים שמורים לתאים להתחדש, להשתקם ולהתרענן בדיוק מרשים.",
  ),
  "science.p2.title": L("Cellular Diagnostics", "Клеточная диагностика", "אבחון תאי"),
  "science.p2.body": L(
    "Mitoscan reads the skin beneath the surface, turning data into a personalized longevity roadmap.",
    "Mitoscan считывает кожу под поверхностью, превращая данные в персональную карту долголетия.",
    "Mitoscan קורא את העור מתחת לפני השטח והופך נתונים למפת דרכים אישית לאריכות ימים.",
  ),
  "science.p3.title": L("Optimized Delivery", "Оптимальная доставка", "החדרה ממוטבת"),
  "science.p3.body": L(
    "Precision devices and conductive mediums ensure every active reaches exactly where it matters.",
    "Прецизионные устройства и проводящие среды доставляют каждый актив точно туда, где он нужен.",
    "מכשירים מדויקים ומדיומים מוליכים מבטיחים שכל חומר פעיל מגיע בדיוק לאן שצריך.",
  ),
  "science.p4.title": L("Professional Standard", "Профессиональный стандарт", "תקן מקצועי"),
  "science.p4.body": L(
    "Formulated and manufactured to clinical-grade standards for consistent, trusted results.",
    "Разработано и произведено по клиническим стандартам ради стабильного и надёжного результата.",
    "פותח ויוצר לפי תקנים קליניים לתוצאות עקביות ואמינות.",
  ),
} satisfies Dictionary;

export type ScienceKey = keyof typeof scienceDictionary;
