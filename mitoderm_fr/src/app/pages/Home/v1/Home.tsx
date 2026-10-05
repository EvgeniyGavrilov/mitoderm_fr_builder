import pageBlocks from "./Home/components-list.json";
import { generatedComponents } from "@app/generated/registry";
import { createElement, type ComponentType } from "react";
import { Fragment } from "react";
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
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";

const builtins = { Hero, SpotlightImageMask, Intro, Philosophy, ProductCategories,
  TechExplainer, ProductShowcase, Science, Trust, WhyMitoderm, CTA };

export function Home() {
  const { t } = useLang();
  useDocumentMeta("", t("hero.desc"));
  return (
    <>
      {pageBlocks.map((block, index) => (
        <Fragment key={block.key}>
          {(() => {
            const Component = ({ ...builtins, ...generatedComponents } as Record<string, ComponentType<any>>)[block.componentId];
            // Новый модуль может появиться на один HMR-цикл позже JSON.
            return Component ? createElement(Component, {
              ...block.props, ...("dataSource" in block && block.dataSource === "products" ? { products } : {}),
            }) : null;
          })()}
          <ComponentBuilder
            sourceFile="src/app/pages/Home/v1/Home/components-list.json"
            collection="pageBlocks"
            after={block.key}
            before={pageBlocks[index + 1]?.key}
            blueprint={{
              id: block.key,
              label: `Add block after ${block.label}`,
              description: `Insert a generated section at ${block.label.toLowerCase()} position and keep the component contract intact.`,
              rules: COMPONENT_BUILDER_RULES,
            }}
            rules={COMPONENT_BUILDER_RULES}
          />
        </Fragment>
      ))}
    </>
  );
}
