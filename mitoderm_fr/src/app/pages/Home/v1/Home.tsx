import pageBlocks from "./Home/components-list.json";
import { componentRegistry } from "@app/components/registry";
import { createElement, type ComponentType } from "react";
import { Fragment } from "react";

import { products } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";

export function Home() {
  const { t } = useLang();
  useDocumentMeta("", t("hero.desc"));
  return (
    <>
      {pageBlocks.map((block, index) => (
        "hidden" in block && block.hidden === true ? null : <Fragment key={block.key}>
          {(() => {
            const Component = (componentRegistry as Record<string, ComponentType<any>>)[block.componentId];
            // Новый модуль может появиться на один HMR-цикл позже JSON.
            return Component ? createElement(Component, {
              __placement: { sourceFile: "src/app/pages/Home/v1/Home/components-list.json", blockKey: block.key, componentId: block.componentId, version: (block as { version?: string }).version },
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
