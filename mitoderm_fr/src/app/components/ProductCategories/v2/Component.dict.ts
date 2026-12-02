import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const dictionary = {
  "cats.kicker": L("Product Categories", "Категории продукции", "קטגוריות מוצרים"),
  "cats.title": L(
    "Four lines, one ecosystem",
    "Четыре линейки, одна экосистема",
    "ארבעה קווים, מערכת אחת",
  ),
  "cats.intro": L(
    "Every Mitoderm protocol starts here. Choose the line that matches the treatment you are building.",
    "Любой протокол Mitoderm начинается здесь. Выберите линейку под процедуру, которую вы выстраиваете.",
    "כל פרוטוקול של Mitoderm מתחיל כאן. בחרו את הקו שמתאים לטיפול שאתם בונים.",
  ),
  "cats.explore": L("Explore the line", "Смотреть линейку", "לצפייה בקו"),
  "cats.learnmore": L("Learn more", "Подробнее", "מידע נוסף"),
  "cats.1.title": L("Biospicule Line", "Линейка биоспикул", "קו הביוספיקולות"),
  "cats.1.sub": L(
    "Clinic + home spicule system",
    "Спикульная система: клиника + дом",
    "מערכת ספיקולות: מרפאה ובית",
  ),
  "cats.2.title": L("Synthetic Exosomes", "Синтетические экзосомы", "אקסוזומים סינתטיים"),
  "cats.2.line2": L("Face Treatment", "Уход за лицом", "טיפולי פנים"),
  "cats.2.sub": L(
    "Clinic treatment + home support · NAD+ longevity peeling",
    "Процедура в клинике + домашняя поддержка · NAD+-пилинг долголетия",
    "טיפול במרפאה + תמיכה ביתית · פילינג NAD+ לאריכות ימים",
  ),
  "cats.3.title": L("Hair & Scalp", "Волосы и кожа головы", "שיער וקרקפת"),
  "cats.3.line2": L("Synthetic Exosomes", "Синтетические экзосомы", "אקסוזומים סינתטיים"),
  "cats.3.sub": L(
    "Professional scalp care + daily maintenance",
    "Профессиональный уход за кожей головы + ежедневная поддержка",
    "טיפול מקצועי בקרקפת + תחזוקה יומית",
  ),
  "cats.4.title": L("Devices", "Устройства", "מכשירים"),
  "cats.4.sub": L(
    "Diagnostics + active delivery",
    "Диагностика + доставка активов",
    "אבחון + החדרת חומרים פעילים",
  ),
  "cats.open": L("Show products", "Показать средства", "הצגת מוצרים"),
  "cats.close": L("Hide products", "Скрыть средства", "הסתרת מוצרים"),
  "use.professional": L(
    "Professional use",
    "Профессиональное применение",
    "שימוש מקצועי",
  ),
  "use.home": L("Home use", "Домашний уход", "טיפוח ביתי"),
} satisfies Dictionary;

export type ProductCategoriesKey = keyof typeof dictionary;
