import { getComponentDictionary } from "@app/components/registry";
import { dataDictionary } from "./dataTranslations";
import { getLegalDictionary } from "@pages/Legal";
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
    ...getLegalDictionary(),
    ...getSpecialistsDictionary(),
    ...getSpecialistDetailDictionary(),
    ...getJournalDictionary(),
    ...getArticleDetailDictionary(),
    ...getEventsDictionary(),
  };
}
