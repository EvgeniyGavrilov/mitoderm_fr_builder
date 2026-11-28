import { PageBlock } from "@app/versioning/PageBlock";
import { useSceneReady, type SceneReadinessSource } from "@app/scene-animation/sceneReadiness";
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
  sceneReadiness?: SceneReadinessSource;
  hidden?: boolean;
  version?: string;
};
const pageBlocks: readonly Block[] = blocks;
// При создании v2 изменить версию в этом пути вместе с регистрацией index.ts.
const sourceFile = `src/app/pages/${identity.id}/v1/components-list.json`;

function ConfiguredBlock({ block }: { block: Block }) {
  const pageIsReady = useSceneReady(block.sceneReadiness);
  const Component = componentRegistry[block.componentId];
  return Component ? createElement(Component, {
    ...block.props, ...(block.sceneReadiness ? { pageIsReady } : {}),
    __placement: { sourceFile, blockKey: block.key, componentId: block.componentId, version: block.version },
  }) : null;
}

export function Page() {
  // До наполнения страницы используется общий title; собственные метаданные добавляет AI.
  useDocumentMeta("");

  const renderBlock = (block: Block, index: number) => (
    <PageBlock key={block.key} sourceFile={sourceFile} blockKey={block.key} hidden={block.hidden}>
      <ConfiguredBlock block={block} />
      <ComponentBuilder
        sourceFile={sourceFile}
        collection="pageBlocks"
        after={block.key}
        before={pageBlocks[index + 1]?.key}
        rules={COMPONENT_BUILDER_RULES}
      />
    </PageBlock>
  );

  return (
    <>
      {/* Пустая страница тоже имеет точку вставки; undefined отправляется как null. */}
      <ComponentBuilder
        sourceFile={sourceFile}
        collection="pageBlocks"
        before={pageBlocks[0]?.key}
        rules={COMPONENT_BUILDER_RULES}
      />
      {pageBlocks.map(renderBlock)}
    </>
  );
}
