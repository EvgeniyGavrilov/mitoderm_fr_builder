import { getGeneratedDictionary } from "@app/generated/registry";
import { getNavbarDictionary } from "@components/Navbar";
import { dataDictionary } from "./dataTranslations";
import { getIntroDictionary } from "@components/Intro";
import { getProductSpotlightDictionary } from "@components/ProductSpotlight";
import { getPhilosophyDictionary } from "@components/Philosophy";
import { getProductShowcaseDictionary } from "@components/ProductShowcase";
import { getScienceDictionary } from "@components/Science";
import { getProductDetailDictionary } from "@pages/ProductDetail";
import { getWhyMitodermDictionary } from "@components/WhyMitoderm";
import { getCTADictionary } from "@components/CTA";
import { getFooterDictionary } from "@components/Footer";
import { getTrustDictionary } from "@components/Trust";
import { getBeforeAfterDictionary } from "@components/BeforeAfter";
import { getSpecialistsDictionary } from "@pages/Specialists";
import { getSpecialistDetailDictionary } from "@pages/SpecialistDetail";
import { getCookieBannerDictionary } from "@components/CookieBanner";
import { getJournalDictionary } from "@pages/Journal";
import { getArticleDetailDictionary } from "@pages/ArticleDetail";
import { getEventsDictionary } from "@pages/Events";
import { getProductCategoriesDictionary } from "@components/ProductCategories";
import { getTechExplainerDictionary } from "@components/TechExplainer";

/** Assemble after module initialization: component dictionaries use L from i18n. */
export function getDictionary() {
  return {
    ...dataDictionary,
    ...getGeneratedDictionary(),
    ...getNavbarDictionary(),
    ...getIntroDictionary(),
    ...getProductSpotlightDictionary(),
    ...getPhilosophyDictionary(),
    ...getProductShowcaseDictionary(),
    ...getScienceDictionary(),
    ...getProductDetailDictionary(),
    ...getWhyMitodermDictionary(),
    ...getCTADictionary(),
    ...getFooterDictionary(),
    ...getTrustDictionary(),
    ...getBeforeAfterDictionary(),
    ...getSpecialistsDictionary(),
    ...getSpecialistDetailDictionary(),
    ...getCookieBannerDictionary(),
    ...getJournalDictionary(),
    ...getArticleDetailDictionary(),
    ...getEventsDictionary(),
    ...getProductCategoriesDictionary(),
    ...getTechExplainerDictionary(),
  };
}
