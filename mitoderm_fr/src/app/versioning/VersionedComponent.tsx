import { ComponentDictionaryContext } from "@i18n/componentDictionary";
import type { Dictionary } from "@i18n/dictionary";
import { createElement, type ComponentProps, type ComponentType, type ElementType } from "react";
import { getVersionOverrides, selectVersion, useVersionSnapshot } from "./versions";
import { ComponentPlacementProvider, placementScope, useComponentPlacement, type ComponentPlacement } from "./ComponentPlacement";
import { placementSelection } from "./placementSelection";
import { VersionControl } from "./VersionControl";
import { VersionControlOverlay } from "./VersionControlOverlay";
import { EditingAvailabilityProvider } from "./EditingContext";

export type ComponentVersion<P extends object> = { Component: ComponentType<P>; dictionary?: Dictionary };
export type VersionedOptions = { showVersionControl?: boolean; showEditControl?: boolean };

/** React infers unknown for functions without a props parameter. */
export type VersionedProps<C extends ElementType> = ComponentProps<C> extends object
  ? ComponentProps<C>
  : Record<string, never>;

/** Remount only the selected implementation when its version changes. */
export function VersionedComponent<P extends object>({ id, versions, componentProps, showVersionControl = true, showEditControl = true }: {
  id: string;
  versions: Record<string, ComponentVersion<P>>;
  componentProps: P;
  showVersionControl?: boolean;
  showEditControl?: boolean;
}) {
  const snapshot = useVersionSnapshot();
  const placement = useComponentPlacement(id);
  const fallback = selectVersion(id, versions, snapshot);
  const version = placementSelection(fallback.version, Object.keys(versions), getVersionOverrides()[placementScope(id, placement)] ?? placement?.version);
  const selected = { version, value: versions[version] };
  const availableVersions = Object.keys(versions);
  // Each versioned component owns its editing policy. Disabling a page's
  // editor must not disable independently versioned blocks inside that page.
  const editingEnabled = import.meta.env.DEV && import.meta.env.MODE === "versions" && showEditControl;
  const showControl = showVersionControl && import.meta.env.DEV && import.meta.env.MODE === "versions";
  const implementation = (
    <EditingAvailabilityProvider value={editingEnabled}>
      <ComponentDictionaryContext.Provider value={selected.value.dictionary}>
        {createElement(selected.value.Component, { ...componentProps, key: selected.version })}
      </ComponentDictionaryContext.Provider>
    </EditingAvailabilityProvider>
  );
  return showControl ? (
    <VersionControlOverlay version={selected.version} control={(onClose) => <VersionControl componentId={id} versions={availableVersions} onClose={onClose} />}>
      {implementation}
    </VersionControlOverlay>
  ) : implementation;
}

/** Lazy definitions avoid initialization cycles between components and i18n. */
export function createVersionedComponent<P extends object>(
  id: string,
  versions: () => Record<string, ComponentVersion<P>>,
  options: VersionedOptions = {},
) {
  function RuntimeComponent(props: P & { __placement?: ComponentPlacement }) {
    const { __placement, ...implementationProps } = props;
    const content = <VersionedComponent id={id} versions={versions()} componentProps={implementationProps as P} {...options} />;
    return __placement ? <ComponentPlacementProvider value={__placement}>{content}</ComponentPlacementProvider> : content;
  }
  RuntimeComponent.displayName = `Versioned(${id})`;
  return RuntimeComponent;
}
