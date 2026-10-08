import { getComponentDictionary } from "@app/components/registry";
import { dataDictionary } from "./dataTranslations";
import { getProductDetailDictionary } from "@pages/ProductDetail";
import { getSpecialistsDictionary } from "@pages/Specialists";
import { getSpecialistDetailDictionary } from "@pages/SpecialistDetail";
import { getJournalDictionary } from "@pages/Journal";
import { getArticleDetailDictionary } from "@pages/ArticleDetail";
import { getEventsDictionary } from "@pages/Events";

/** Assemble after module initialization: component dictionaries use L from i18n. */
export function getDictionary() {
  return {
    ...dataDictionary,
    ...getComponentDictionary(),
    ...getProductDetailDictionary(),
    ...getSpecialistsDictionary(),
    ...getSpecialistDetailDictionary(),
    ...getJournalDictionary(),
    ...getArticleDetailDictionary(),
    ...getEventsDictionary(),
  };
}
