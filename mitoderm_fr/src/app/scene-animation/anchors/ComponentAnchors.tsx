import { createContext, useContext, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

const Scope = createContext('site');
/** Stable across reloads, language changes and keyed list reordering. Not a React useId. */
export function anchorToken(identity: string) {
  let hash = 14695981039346656037n;
  for (const char of identity) { hash ^= BigInt(char.codePointAt(0)!); hash = BigInt.asUintN(64, hash * 1099511628211n); }
  return `node-${hash.toString(36)}`;
}
function tokens(element: Element, attribute: string, token: string, add: boolean) {
  const next = new Set((element.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean));
  if (add) next.add(token); else next.delete(token);
  const value = [...next].join(' ');
  if (value) { if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value); }
  else element.removeAttribute(attribute);
}
/** Marks existing roots; never inserts a layout wrapper around flex/grid children. */
export function ComponentAnchors({ componentId, identity, children }: { componentId: string; identity?: string; children: ReactNode }) {
  const parent = useContext(Scope), instance = useId();
  const scope = `${parent}/${componentId}/${identity ?? 'singleton'}`;
  const start = useRef<HTMLSpanElement>(null), end = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const marked = new Map<Element, string>();
    const sync = () => {
      const current = new Map<Element, string>();
      let node = start.current?.nextElementSibling, index = 0;
      while (node && node !== end.current) {
        if (!node.hasAttribute('data-scene-boundary') && !node.hasAttribute('hidden') && !node.hasAttribute('data-editor-tools')) {
          const item = node.getAttribute('data-scene-item');
          const token = anchorToken(`${scope}/${item ? `item:${item}` : `root:${index}`}`);
          current.set(node, token); index++;
        }
        node = node.nextElementSibling;
      }
      for (const [element, token] of marked) if (current.get(element) !== token) {
        tokens(element, 'data-scene-node', token, false);
        tokens(element, 'data-scene-component', componentId, false);
        tokens(element, 'data-scene-instance', instance, false);
      }
      for (const [element, token] of current) {
        tokens(element, 'data-scene-node', token, true);
        tokens(element, 'data-scene-component', componentId, true);
        tokens(element, 'data-scene-instance', instance, true);
      }
      marked.clear(); current.forEach((token, element) => marked.set(element, token));
    };
    sync();
    const observer = new MutationObserver(sync);
    if (start.current?.parentNode) observer.observe(start.current.parentNode, { childList: true });
    return () => {
      observer.disconnect();
      for (const [element, token] of marked) {
        tokens(element, 'data-scene-node', token, false);
        tokens(element, 'data-scene-component', componentId, false);
        tokens(element, 'data-scene-instance', instance, false);
      }
    };
  }, [scope, componentId, instance]);
  return <Scope.Provider value={scope}><span hidden data-scene-boundary aria-hidden="true" ref={start} />{children}<span hidden data-scene-boundary aria-hidden="true" ref={end} /></Scope.Provider>;
}

export function componentEntity(props: object): string | undefined {
  const data = props as Record<string, unknown>;
  if (typeof data.id === 'string' || typeof data.id === 'number') return `id:${data.id}`;
  for (const key of ['product', 'item', 'line']) {
    const value = data[key] as { id?: unknown } | undefined;
    if (value && (typeof value.id === 'string' || typeof value.id === 'number')) return `${key}:${value.id}`;
  }
}
