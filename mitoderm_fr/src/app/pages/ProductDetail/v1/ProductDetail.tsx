import { usePageOrder } from "@app/versioning/pageOrder";
import { PageBlock } from "@app/versioning/PageBlock";
import project from "@app/config/project.json";
import versionInfo from "./version.json";
import { compositionPath } from "@app/config/versionMetadata";
import identity from "../identity.json";
import { createElement } from "react";
import { useParams, Navigate } from "react-router";
import { products, productLines } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import { componentRegistry } from "@app/components/registry";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";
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
const sourceFile = compositionPath(project, identity, versionInfo);

export function ProductDetail() {
  const [pageBlocks, pageOrder] = usePageOrder(initialPageBlocks);
  const { id } = useParams();
  const { tr } = useLang();
  const product = products.find(product => product.id === id);
  useDocumentMeta(product ? product.name : "", product ? tr(product.subtitle) : undefined);
  if (!product) return <Navigate to="/#collection" replace />;

  const line = productLines.find(line => line.id === product.line);
  const related = products.filter(item => item.line === product.line && item.id !== product.id);
  const showRelated = related.length > 0 && pageBlocks.some(block => block.dataSource === "related" && block.hidden !== true);
  // JSON хранит порядок и настройки; актуальные данные маршрута остаются в странице.
  const dataSources: Record<string, Record<string, unknown>> = {
    product: { product, line },
    highlights: { highlights: product.highlights, withBottomSpacing: !showRelated },
    related: { products: related },
    line: { line: product.line },
  };

  return (
    <div style={{ backgroundColor: "var(--mito-ink)" }}>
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
