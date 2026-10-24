import { Fragment, createElement } from "react";
import identity from "../identity.json";
import blocks from "./Page/components-list.json";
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
const pageBlocks: readonly Block[] = blocks;
// При создании v2 изменить версию в этом пути вместе с регистрацией index.ts.
const sourceFile = `src/app/pages/${identity.id}/v1/Page/components-list.json`;

export function Page() {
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
      {pageBlocks.map((block, index) => block.hidden === true ? null : (
        <Fragment key={block.key}>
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
        </Fragment>
      ))}
    </>
  );
}
