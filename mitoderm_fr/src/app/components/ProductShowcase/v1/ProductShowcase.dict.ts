import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const productShowcaseDictionary = {
  "showcase.kicker": L("The Collection", "Коллекция", "הקולקציה"),
  "showcase.title": L(
    "A complete ecosystem of regeneration",
    "Целостная экосистема регенерации",
    "אקוסיסטם שלם של התחדשות",
  ),
  "showcase.learnmore": L("Learn more", "Подробнее", "מידע נוסף"),
  "showcase.swipe": L("swipe", "листайте", "החליקו"),
  "showcase.line": L("Line", "Линейка", "קו"),
  "catalog.kicker": L("Product Catalog", "Каталог продукции", "קטלוג מוצרים"),
  "catalog.title": L("Explore by product line", "По линейкам продукции", "לפי קווי מוצר"),
  "catalog.all": L("All Lines", "Все линейки", "כל הקווים"),
  "catalog.intro": L(
    "Every Mitoderm product, organised by line — from exosome facial regeneration to diagnostics and delivery devices.",
    "Вся продукция Mitoderm по линейкам — от экзосомной регенерации лица до устройств диагностики и доставки.",
    "כל מוצרי Mitoderm, מסודרים לפי קו — מהתחדשות פנים מבוססת אקסוזומים ועד מכשירי אבחון והחדרה.",
  ),
  "catalog.viewdetails": L("View details", "Подробнее", "פרטים"),
  "catalog.comingsoon": L("Coming Soon", "Скоро", "בקרוב"),
  "catalog.cs.dev": L("in development", "в разработке", "בפיתוח"),
  "catalog.cs.body": L(
    "This line is being perfected in our labs. Join the partner list to be the first to access it when it launches.",
    "Эта линейка совершенствуется в наших лабораториях. Вступите в список партнёров, чтобы получить доступ первыми.",
    "הקו הזה נמצא בשכלול במעבדות שלנו. הצטרפו לרשימת השותפים כדי לקבל גישה ראשונים.",
  ),
  "catalog.notify": L("Notify me", "Сообщить мне", "עדכנו אותי"),
} satisfies Dictionary;

export type ProductShowcaseKey = keyof typeof productShowcaseDictionary;
