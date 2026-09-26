import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const productDetailDictionary = {
  "catalog.consult": L("Request a consultation", "Запросить консультацию", "בקשת ייעוץ"),
  "catalog.related": L("From the same line", "Из этой же линейки", "מאותו קו מוצר"),
  "catalog.back": L("Back to catalog", "Назад в каталог", "חזרה לקטלוג"),
  "catalog.highlights": L("Highlights", "Ключевое", "עיקרי הדברים"),
} satisfies Dictionary;

export type ProductDetailKey = keyof typeof productDetailDictionary;
