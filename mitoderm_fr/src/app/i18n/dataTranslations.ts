import { articlesDataDictionary } from "@data/articles.dict";
import { eventsDataDictionary } from "@data/events.dict";
import { legalDataDictionary } from "@data/legal.dict";
import { productsDataDictionary } from "@data/products.dict";
import { specialistsDataDictionary } from "@data/specialists.dict";
import { trustDataDictionary } from "@data/trust.dict";
import { beforeAfterDataDictionary } from "@data/beforeAfter.dict";
import type { Localized } from "./i18n";

export const dataDictionary = {
  ...articlesDataDictionary,
  ...eventsDataDictionary,
  ...legalDataDictionary,
  ...productsDataDictionary,
  ...specialistsDataDictionary,
  ...trustDataDictionary,
  ...beforeAfterDataDictionary,
};
export type DataKey = keyof typeof dataDictionary;
export type KeyedLocalized = Localized & { readonly translationKey: DataKey };

/** Keep localized data compatible with metadata/search while exposing its dictionary identity. */
export function dataText(key: DataKey): KeyedLocalized {
  return { ...dataDictionary[key], translationKey: key };
}
