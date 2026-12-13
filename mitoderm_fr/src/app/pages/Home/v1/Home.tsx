import { usePageOrder } from "@app/versioning/pageOrder";
import { PageBlock } from "@app/versioning/PageBlock";
import project from "@app/config/project.json";
import versionInfo from "./version.json";
import { compositionPath } from "@app/config/versionMetadata";
import identity from "../identity.json";
import initialPageBlocks from "./components-list.json";
import { componentRegistry } from "@app/components/registry";
import { createElement, type ComponentType } from "react";

import { products } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";

export function Home() {
  const [pageBlocks, pageOrder] = usePageOrder(initialPageBlocks);
  const { t } = useLang();
  useDocumentMeta("", t("hero.desc"));
  return (
    <>
      {pageBlocks.map((block, index) => (
        <PageBlock order={pageOrder} key={block.key} sourceFile={compositionPath(project, identity, versionInfo)} blockKey={block.key} hidden={"hidden" in block && block.hidden === true}>
          {(() => {
            const Component = (componentRegistry as Record<string, ComponentType<any>>)[block.componentId];
            // Новый модуль может появиться на один HMR-цикл позже JSON.
            return Component ? createElement(Component, {
              __placement: { sourceFile: compositionPath(project, identity, versionInfo), blockKey: block.key, componentId: block.componentId, version: (block as { version?: string }).version },
              ...block.props, ...("dataSource" in block && block.dataSource === "products" ? { products } : {}),
            }) : null;
          })()}
          <ComponentBuilder
            sourceFile={compositionPath(project, identity, versionInfo)}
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
        </PageBlock>
      ))}
    </>
  );
}
