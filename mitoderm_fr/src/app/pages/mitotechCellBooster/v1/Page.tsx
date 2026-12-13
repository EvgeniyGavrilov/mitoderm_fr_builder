import { usePageOrder } from "@app/versioning/pageOrder";
import { PageBlock } from "@app/versioning/PageBlock";
import { createElement } from "react";
import identity from "../identity.json";
import blocks from "./components-list.json";
import { componentRegistry } from "@app/components/registry";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

type Block = {
  key: string;
  componentId: string;
  label: string;
  props: Record<string, unknown>;
  hidden?: boolean;
  version?: string;
};
const initialPageBlocks: readonly Block[] = blocks;
// При создании v2 изменить версию в этом пути вместе с регистрацией index.ts.
const sourceFile = `src/app/pages/${identity.id}/v1/components-list.json`;

export function Page() {
  const [pageBlocks, pageOrder] = usePageOrder(initialPageBlocks);
  // До наполнения страницы используется общий title; собственные метаданные добавляет AI.
  useDocumentMeta("");

  return (
    <>
      {/* Пустая страница тоже имеет точку вставки; undefined отправляется как null. */}
      <ComponentBuilder
        sourceFile={sourceFile}
        collection="pageBlocks"
        before={pageBlocks[0]?.key}
        rules={COMPONENT_BUILDER_RULES}
      />
      {pageBlocks.map((block, index) => (
        <PageBlock order={pageOrder} key={block.key} sourceFile={sourceFile} blockKey={block.key} hidden={block.hidden}>
          {(() => {
            const Component = componentRegistry[block.componentId];
            // JSON может обновиться на один HMR-цикл раньше нового модуля.
            return Component ? createElement(Component, { ...block.props, __placement: { sourceFile, blockKey: block.key, componentId: block.componentId, version: block.version } }) : null;
          })()}
          <ComponentBuilder
            sourceFile={sourceFile}
            collection="pageBlocks"
            after={block.key}
            before={pageBlocks[index + 1]?.key}
            rules={COMPONENT_BUILDER_RULES}
          />
        </PageBlock>
      ))}
    </>
  );
}
