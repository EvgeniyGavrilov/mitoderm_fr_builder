import { Hero } from "@components/Hero";
import { SpotlightImageMask } from "@components/SpotlightImageMask";

import { Intro } from "@components/Intro";
import { Philosophy } from "@components/Philosophy";
import { ProductCategories } from "@components/ProductCategories";
import { TechExplainer } from "@components/TechExplainer";
import { ProductShowcase } from "@components/ProductShowcase";
import { Science } from "@components/Science";
import { Trust } from "@components/Trust";
import { WhyMitoderm } from "@components/WhyMitoderm";
import { CTA } from "@components/CTA";
import { products } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

export function Home() {
  const { t } = useLang();
  useDocumentMeta("", t("hero.desc"));
  return (
    <>
      <Hero />
      <SpotlightImageMask 
        radius={230}
        imgBottomSrc="https://range-unify-55494204.figma.site/_components/v2/e257315aa58617cb87d78b7992ee2b1dc18a6239/112.c9695e2c.png"
        imgTopSrc="https://range-unify-55494204.figma.site/_components/v2/e257315aa58617cb87d78b7992ee2b1dc18a6239/111.40a77c3c.png" 
      />
      <Intro />
      <ProductCategories />
      <TechExplainer line="biospicules" />
      <WhyMitoderm />
      <Philosophy />
      <ProductShowcase products={products} />
      <Science />
      <Trust />
      <CTA />
    </>
  );
}
