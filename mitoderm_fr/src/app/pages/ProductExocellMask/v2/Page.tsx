import { usePageOrder } from "@app/versioning/pageOrder";
import { PageBlock } from "@app/versioning/PageBlock";
import { createElement } from "react";
import { Navigate } from "react-router";
import { products, productLines } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import { componentRegistry } from "@app/components/registry";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";
import identity from "../identity.json";
import blocks from "./components-list.json";

type Block = {
  key: string;
  componentId: string;
  label: string;
  props: Record<string, unknown>;
  dataSource?: string;
  hidden?: boolean;
};
const initialPageBlocks: readonly Block[] = blocks;
const sourceFile = `src/app/pages/${identity.id}/v2/components-list.json`;

export function Page() {
  const [pageBlocks, pageOrder] = usePageOrder(initialPageBlocks);
  const { tr } = useLang();
  const product = products.find(product => product.id === identity.productId);
  useDocumentMeta(product ? product.name : "", product ? tr(product.subtitle) : undefined);
  if (!product) return <Navigate to="/#collection" replace />;

  const line = productLines.find(line => line.id === product.line);
  const related = products.filter(item => item.line === product.line && item.id !== product.id);
  const showRelated = related.length > 0 && pageBlocks.some(block => block.dataSource === "related" && block.hidden !== true);
  // JSON хранит порядок и настройки; данные закреплённого товара остаются в странице.
  const dataSources: Record<string, Record<string, unknown>> = {
    product: { product, line },
    highlights: { highlights: product.highlights, withBottomSpacing: !showRelated },
    related: { products: related },
    line: { line: product.line },
  };

  return (
    <div data-scene-page="product/exocell-mask" style={{ backgroundColor: "var(--mito-ink)" }}>
      {pageBlocks.map((block, index) => (
        <PageBlock order={pageOrder} key={block.key} sourceFile={sourceFile} blockKey={block.key} hidden={block.hidden}>
          {(() => {
            const Component = componentRegistry[block.componentId];
            // Во время HMR JSON может обновиться раньше нового модуля.
            return Component ? createElement(Component, {
              __placement: { sourceFile: sourceFile, blockKey: block.key, componentId: block.componentId, version: (block as { version?: string }).version },
              ...block.props,
              ...(block.dataSource ? dataSources[block.dataSource] : {}),
            }) : null;
          })()}
          <ComponentBuilder
            sourceFile={sourceFile}
            collection="pageBlocks"
            after={block.key}
            before={pageBlocks[index + 1]?.key}
            blueprint={{
              id: block.key,
              label: `Add block after ${block.label}`,
              description: `Insert a section after ${block.label}.`,
              rules: COMPONENT_BUILDER_RULES,
            }}
            rules={COMPONENT_BUILDER_RULES}
          />
        </PageBlock>
      ))}
    </div>
  );
}
