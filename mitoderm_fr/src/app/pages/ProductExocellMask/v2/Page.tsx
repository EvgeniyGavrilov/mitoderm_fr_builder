import { PageBlock } from "@app/versioning/PageBlock";
import { createElement, useId, useState } from "react";
import { Navigate } from "react-router";
import { products, productLines } from "@data/products";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import { componentRegistry } from "@app/components/registry";
import { ComponentBuilder, COMPONENT_BUILDER_RULES } from "@app/versioning/ComponentBuilder";
import { EditableText } from "@app/versioning/EditableText";
import { tabs, navigationLabel } from "./Page.tabs";
import "./Page.css";
import identity from "../identity.json";
import blocks from "./components-list.json";

type Block = {
  key: string;
  componentId: string;
  label: string;
  props: Record<string, unknown>;
  dataSource?: string;
  hidden?: boolean;
  /** Omit to share a block across tabs; set to a tab ID for future content. */
  tabId?: typeof tabs[number]["id"];
};
const pageBlocks: readonly Block[] = blocks;
const sourceFile = `src/app/pages/${identity.id}/v2/components-list.json`;

export function Page() {
  const { tr, dir } = useLang();
  const [activeTab, setActiveTab] = useState<string>(tabs[0].id);
  const tabsId = useId();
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
      <div className="exocell-tabs-wrap">
        <div className="exocell-tabs" role="tablist" aria-label={tr(navigationLabel)} dir={dir}>
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${tabsId}-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`${tabsId}-panel`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="exocell-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={event => {
                let next = index;
                const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
                const backward = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
                if (event.key === forward) next = (index + 1) % tabs.length;
                else if (event.key === backward) next = (index - 1 + tabs.length) % tabs.length;
                else if (event.key === "Home") next = 0;
                else if (event.key === "End") next = tabs.length - 1;
                else return;
                event.preventDefault();
                setActiveTab(tabs[next].id);
                const target = document.getElementById(`${tabsId}-${tabs[next].id}`);
                target?.focus({ preventScroll: true });
                target?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "auto" });
              }}
            >
              <EditableText localized={tab.label} />
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${activeTab}`} tabIndex={0}>
      {pageBlocks.map((block, index) => (block.tabId && block.tabId !== activeTab) ? null : (
        <PageBlock key={block.key} sourceFile={sourceFile} blockKey={block.key} hidden={block.hidden}>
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
    </div>
  );
}
