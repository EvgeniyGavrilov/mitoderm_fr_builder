import { useLayoutEffect, useMemo, useReducer } from 'react';
import { isPageElement } from '@app/scene-animation/anchors/targets';
import type { AnchorMenuItem } from './useAnchorScrollSpy';

export const SCENE_PROVIDER_SELECTOR = '[data-readiness-provider="scene"]';
export type SceneMetadataStatus = 'not-required' | 'invalid' | 'missing' | 'ambiguous' | 'not-scene' | 'pending' | 'ready';
export type SceneMetadataState = { selector: string; status: SceneMetadataStatus; ready: boolean };

export function readSceneMetadata(selector?: string): SceneMetadataState {
  const value = selector?.trim() ?? '';
  if (!value) return { selector: '', status: 'not-required', ready: true };
  if (typeof document === 'undefined') return { selector: value, status: 'pending', ready: false };
  let matches: Element[];
  try { matches = [...document.querySelectorAll(value)].filter(isPageElement); }
  catch { return { selector: value, status: 'invalid', ready: false }; }
  if (!matches.length) return { selector: value, status: 'missing', ready: false };
  if (matches.length > 1) return { selector: value, status: 'ambiguous', ready: false };
  const element = matches[0];
  if (!element.matches(SCENE_PROVIDER_SELECTOR)) return { selector: value, status: 'not-scene', ready: false };
  const ready = element.getAttribute('data-ready') === 'true';
  return { selector: value, status: ready ? 'ready' : 'pending', ready };
}

function useMetadataRevision(active: boolean) {
  const [revision, refresh] = useReducer(value => value + 1, 0);
  useLayoutEffect(() => {
    if (!active) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; refresh(); });
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['id', 'class', 'style', 'hidden', 'inert', 'data-scene-node', 'data-readiness-provider', 'data-ready'] });
    refresh();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [active]);
  return revision;
}

export function useSceneMetadataState(selector?: string) {
  const revision = useMetadataRevision(Boolean(selector?.trim()));
  return useMemo(() => readSceneMetadata(selector), [selector, revision]);
}

export function useSceneMetadata(items: readonly AnchorMenuItem[], menuSceneSelector?: string) {
  const active = Boolean(menuSceneSelector?.trim()) || items.some(item => item.sceneSelector?.trim());
  const revision = useMetadataRevision(active);
  return useMemo(() => new Map(items.map(item => [item.id,
    readSceneMetadata(item.sceneSelector === undefined ? menuSceneSelector : item.sceneSelector),
  ] as const)), [items, menuSceneSelector, revision]);
}
