import { getVersionIdentity } from "../config/identityCatalog";
import { ComponentDictionaryContext } from "@i18n/componentDictionary";
import type { Dictionary } from "@i18n/dictionary";
import { getComponentVersion } from "@app/components/registry";
import { ComponentPreviewBoundary } from "./ComponentPreviewBoundary";
import { createElement, useState, useEffect, useCallback, type ComponentProps, type ComponentType, type ElementType } from "react";
import { getVersionOverrides, selectVersion, useVersionSnapshot } from "./versions";
import { ComponentPlacementProvider, placementScope, useComponentPlacement, type ComponentPlacement, type PlacementPreview } from "./ComponentPlacement";
import { placementSelection } from "./placementSelection";
import { ComponentLinkAreas } from "./link-areas/ComponentLinkAreas";
import { VersionControl } from "./VersionControl";
import { VersionControlOverlay } from "./VersionControlOverlay";
import { EditingAvailabilityProvider } from "./EditingContext";
import { ComponentAnchors, componentEntity } from "@app/scene-animation/anchors/ComponentAnchors";
import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { usePageBlock } from './PageBlock';
import { SceneNavAddItem, SceneNavItemEditor } from './scene-nav/SceneNavTrackingEditor';
import { isTrackingItems, type TrackingItem, type TrackingUpdate } from './scene-nav/api';

const NO_TRACKING_ITEMS: TrackingItem[] = [];

export type ComponentVersion<P extends object> = { Component: ComponentType<P>; dictionary?: Dictionary };
export type VersionedOptions = { showVersionControl?: boolean; showEditControl?: boolean };

/** React infers unknown for functions without a props parameter. */
export type VersionedProps<C extends ElementType> = ComponentProps<C> extends object
  ? ComponentProps<C>
  : Record<string, never>;

/** Remount only the selected implementation when its version changes. */
export function VersionedComponent<P extends object>({ id, versions, componentProps, showVersionControl = true, showEditControl = true, assignedVersion, sceneKey }: {
  id: string;
  versions: Record<string, ComponentVersion<P>>;
  componentProps: P;
  showVersionControl?: boolean;
  showEditControl?: boolean;
  assignedVersion?: string;
  sceneKey?: string;
}) {
  const snapshot = useVersionSnapshot();
  const [preview, setPreview] = useState<PlacementPreview | null>(null);
  const placement = useComponentPlacement(id);
  const pageBlock = usePageBlock(placement);
  const fallback = selectVersion(id, versions, snapshot);
  const version = placementSelection(fallback.version, Object.keys(versions), getVersionOverrides()[placementScope(id, placement)] ?? assignedVersion ?? placement?.version);
  const selected = { version, value: versions[version] };
  const previewVersion = preview ? (preview.componentId === id ? versions[preview.version] : getComponentVersion(preview.componentId, preview.version)) : undefined;
  const displayed = previewVersion ?? selected.value;
  const displayKey = previewVersion ? `${preview!.componentId}/${preview!.version}` : `${id}/${selected.version}`;
  // Saved page props stay authoritative. An API response only updates this
  // placement until fresh props arrive (for example through Vite's JSON HMR).
  const sourceItems = 'items' in componentProps ? componentProps.items : undefined;
  const sourceSceneSelector = 'sceneSelector' in componentProps ? componentProps.sceneSelector : undefined;
  const trackingOwner = placement ? JSON.stringify([placement.sourceFile, placement.blockKey, placement.version, displayKey]) : '';
  const [tracking, setTracking] = useState<{ owner: string; source: unknown; sourceSceneSelector: unknown; items: TrackingItem[]; sceneSelector?: string }>();
  const canTrack = placement !== null && id === 'SceneNavMenu' && (displayKey === 'SceneNavMenu/v1' || displayKey === 'SceneNavMenu/v2');
  const effectiveProps = canTrack && tracking?.owner === trackingOwner && tracking.source === sourceItems && tracking.sourceSceneSelector === sourceSceneSelector
    ? { ...componentProps, items: tracking.items, sceneSelector: tracking.sceneSelector } : componentProps;
  useEffect(() => {
    if (preview?.componentId === id && preview.version === placement?.version) setPreview(null);
  }, [id, placement?.version, preview]);
  const availableVersions = Object.keys(versions);
  // Each versioned component owns its editing policy. Disabling a page's
  // editor must not disable independently versioned blocks inside that page.
  const editingEnabled = (import.meta.env.MODE === 'review' || (import.meta.env.DEV && import.meta.env.MODE === "versions")) && showEditControl;
  const saveTracking = useCallback((update: TrackingUpdate) => setTracking(current => {
    const source = isTrackingItems(sourceItems) ? sourceItems : NO_TRACKING_ITEMS;
    const matches = current?.owner === trackingOwner && current.source === sourceItems && current.sourceSceneSelector === sourceSceneSelector;
    const items = matches ? current.items : source;
    const sceneSelector = matches ? current.sceneSelector : typeof sourceSceneSelector === 'string' ? sourceSceneSelector : undefined;
    return { owner: trackingOwner, source: sourceItems, sourceSceneSelector, items: update(items), sceneSelector };
  }), [trackingOwner, sourceItems, sourceSceneSelector]);
  const saveMenuSceneSelector = useCallback((sceneSelector?: string) => setTracking(current => {
    const source = isTrackingItems(sourceItems) ? sourceItems : NO_TRACKING_ITEMS;
    const matches = current?.owner === trackingOwner && current.source === sourceItems && current.sourceSceneSelector === sourceSceneSelector;
    return { owner: trackingOwner, source: sourceItems, sourceSceneSelector, items: matches ? current.items : source, sceneSelector };
  }), [trackingOwner, sourceItems, sourceSceneSelector]);
  const trackedItems = 'items' in effectiveProps && isTrackingItems(effectiveProps.items) ? effectiveProps.items : NO_TRACKING_ITEMS;
  const trackedSceneSelector = 'sceneSelector' in effectiveProps && typeof effectiveProps.sceneSelector === 'string' ? effectiveProps.sceneSelector : undefined;
  const editorPlacement = editingEnabled && canTrack && placement !== null && (placement.version ?? fallback.version) === selected.version && !previewVersion ? placement : null;
  const renderedProps = editorPlacement ? {
    ...effectiveProps,
    __editor: {
      itemActions: new Map(trackedItems.map(item => [item.id, <SceneNavItemEditor key={`${trackingOwner}:${item.id}`} placement={editorPlacement} item={item}
        menuSceneSelector={trackedSceneSelector} onSaved={saveTracking} onMenuSceneSelectorSaved={saveMenuSceneSelector} />] as const)),
      addAction: <SceneNavAddItem key={trackingOwner} placement={editorPlacement} items={trackedItems} onSaved={saveTracking} />,
    },
  } : effectiveProps;
  const showControl = showVersionControl && (import.meta.env.MODE === 'review' || (import.meta.env.DEV && import.meta.env.MODE === "versions"));
  const implementation = (
    <EditingAvailabilityProvider value={editingEnabled}>
      <ComponentDictionaryContext.Provider value={displayed.dictionary}>
        {previewVersion ? <ComponentPreviewBoundary key={displayKey}>
          {createElement(displayed.Component, { ...renderedProps, key: displayKey })}
        </ComponentPreviewBoundary> : createElement(displayed.Component, { ...renderedProps, key: displayKey })}
      </ComponentDictionaryContext.Provider>
    </EditingAvailabilityProvider>
  );
  const content = showControl ? (
    <VersionControlOverlay version={displayKey} muted={pageBlock?.hidden} onSelectionChange={pageBlock?.setSelected} control={(onClose) => <VersionControl componentId={id} versions={availableVersions} onPreview={setPreview} onClose={onClose} />}>
      {implementation}
    </VersionControlOverlay>
  ) : implementation;
  const anchorIdentity = placement ? `${placement.sourceFile}#${placement.blockKey}` : sceneKey ?? componentEntity(componentProps);
  const displayId = previewVersion ? preview!.componentId : id;
  const displayVersion = previewVersion ? preview!.version : selected.version;
  const isComponent = getVersionIdentity(displayId)?.kind !== "page";
  return <ComponentAnchors componentId={id} identity={anchorIdentity}><ComponentScrollZones>
    {isComponent ? <ComponentLinkAreas componentId={displayId} version={displayVersion}>{content}</ComponentLinkAreas> : content}
  </ComponentScrollZones></ComponentAnchors>;
}

/** Lazy definitions avoid initialization cycles between components and i18n. */
export function createVersionedComponent<P extends object>(
  id: string,
  versions: () => Record<string, ComponentVersion<P>>,
  options: VersionedOptions = {},
) {
  const publishedVersions = () => {
    const all = versions();
    const identity = getVersionIdentity(id);
    return identity ? Object.fromEntries(Object.entries(all).filter(([version]) => identity.versions.includes(version))) : all;
  };
  function RuntimeComponent(props: P & { __placement?: ComponentPlacement; __version?: string; __sceneKey?: string }) {
    // The facade can arrive before identity.json during publication. Recompute
    // the filtered implementations when the passport publishes the new version.
    useVersionSnapshot();
    const { __placement, __version, __sceneKey, ...implementationProps } = props;
    const content = <VersionedComponent id={id} versions={publishedVersions()} componentProps={implementationProps as P} assignedVersion={__version} sceneKey={__sceneKey} {...options} />;
    return __placement ? <ComponentPlacementProvider value={__placement}>{content}</ComponentPlacementProvider> : content;
  }
  RuntimeComponent.getVersion = (version: string) => publishedVersions()[version];
  RuntimeComponent.getVersions = () => Object.keys(publishedVersions());
  RuntimeComponent.displayName = `Versioned(${id})`;
  return RuntimeComponent;
}
