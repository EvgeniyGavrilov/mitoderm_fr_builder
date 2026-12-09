export interface AnchorTarget { selector: string; name: string; element: Element; kind: string }
export type PickMode = 'auto' | 'component' | 'item' | 'heading' | 'action';
export const EDITOR_SELECTOR = '[data-editor-tools], .scene-editor, .version-control-overlay, [data-component-builder]';
export function cssValue(value: string) {
  return `"${value.replace(/[\x00-\x1f\x7f"\\]/g, char => `\\${char.charCodeAt(0).toString(16)} `)}"`;
}
/** Offscreen elements are valid anchors; display:none branches and editor UI are not. */
export function isPageElement(element: Element) {
  if (element.closest(EDITOR_SELECTOR) || element.hasAttribute('data-scene-boundary')) return false;
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.hasAttribute('hidden')) return false;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  }
  return true;
}
export function resolvePageTarget(selector: string): Element {
  let matches: Element[];
  try { matches = [...document.querySelectorAll(selector)].filter(isPageElement); }
  catch { throw new Error(`Некорректный CSS-селектор: ${selector || '(пусто)'}`); }
  if (!matches.length) throw new Error(`Не найден или скрыт элемент: ${selector || '(пусто)'}`);
  if (matches.length !== 1) throw new Error(`Селектор неоднозначен (${matches.length} элементов). Выберите конкретный компонент или элемент списка.`);
  return matches[0];
}
function unique(selector: string, target: Element) {
  try { return selector.length <= 300 && resolvePageTarget(selector) === target; } catch { return false; }
}
function attributes(element: Element) {
  const selectors: string[] = [];
  if (element.id && !element.id.startsWith(':')) selectors.push(`[id=${cssValue(element.id)}]`);
  for (const key of ['data-scene-anchor', 'data-scene-item', 'data-scene-key', 'data-translation-key']) {
    const value = element.getAttribute(key); if (value) selectors.push(`[${key}=${cssValue(value)}]`);
  }
  for (const token of (element.getAttribute('data-scene-node') ?? '').split(/\s+/).filter(Boolean)) selectors.push(`[data-scene-node~=${cssValue(token)}]`);
  return selectors;
}
/** Prefer explicit IDs; never invent positional nth-child/nth-of-type selectors. */
export function targetSelector(element: Element): string | undefined {
  if (!isPageElement(element)) return;
  // Explicit IDs supplied by the composition are the primary anchor contract.
  const explicitId = attributes(element).find(selector => selector.startsWith('[id='));
  if (explicitId && unique(explicitId, element)) return explicitId;
  const scopes: string[] = [];
  const ancestry: Element[] = [];
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) ancestry.unshift(node);
  // Build outer component -> keyed list(s), so duplicate item IDs in different sections are scoped.
  for (const ancestor of ancestry) {
    const attrs = attributes(ancestor);
    const explicitScope = attrs.find(selector => selector.startsWith('[id=') && unique(selector, ancestor));
    if (explicitScope && ancestor.matches('[data-scene-node],[data-scene-item],[data-scene-key],[data-scene-anchor],section,header,footer')) { scopes.unshift(explicitScope); continue; }
    const component = attrs.find(selector => selector.startsWith('[data-scene-node') && unique(selector, ancestor));
    if (component) { scopes.unshift(component); continue; }
    // Responsive layout wrappers must not bind the anchor to desktop or mobile.
    if (scopes.length && !ancestor.matches('[data-scene-item],[data-scene-key],[data-scene-anchor]')) continue;
    let scoped = false;
    for (const scope of [...scopes]) {
      const nested = attrs.map(attr => `${scope} ${attr}`).find(selector => unique(selector, ancestor));
      if (nested) { scopes.unshift(nested); scoped = true; break; }
    }
    if (!scoped) { const absolute = attrs.find(selector => unique(selector, ancestor)); if (absolute) scopes.unshift(absolute); }
  }
  for (const scope of scopes) for (const local of attributes(element)) {
    const selector = `${scope} ${local}`; if (unique(selector, element)) return selector;
  }
  // Keep list items scoped even when currently unique on the entire page.
  if (!scopes.length) for (const selector of attributes(element)) if (unique(selector, element)) return selector;
  // A sole heading/section inside a stable scope is safe: if another is added,
  // runtime reports ambiguity instead of silently switching to an index.
  if (element.matches('h1,h2,h3,h4,header,footer,section,button,a')) {
    for (const scope of scopes) { const selector = `${scope} ${element.tagName.toLowerCase()}`; if (unique(selector, element)) return selector; }
    if (unique(element.tagName.toLowerCase(), element)) return element.tagName.toLowerCase();
  }
}
export function describeTarget(element: Element): AnchorTarget | undefined {
  const selector = targetSelector(element); if (!selector) return;
  const kind = element.hasAttribute('data-scene-item') ? 'Элемент списка' : /^H[1-4]$/.test(element.tagName) ? 'Заголовок' : element.hasAttribute('data-scene-node') ? 'Компонент' : 'Блок';
  const component = element.getAttribute('data-scene-component') || element.closest('[data-scene-component]')?.getAttribute('data-scene-component') || '';
  const title = element.getAttribute('data-scene-label') || element.getAttribute('aria-label') || element.querySelector('h1,h2,h3,h4')?.textContent?.trim() || element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 70) || element.getAttribute('data-scene-anchor') || component || element.tagName;
  return { selector, element, kind, name: `${component ? `${component} · ` : ''}${title}`.slice(0, 180) };
}
export function discoverTargets(): AnchorTarget[] {
  const seen = new Set<string>(), result: AnchorTarget[] = [];
  for (const element of document.querySelectorAll('[data-scene-node], [data-scene-item], [data-scene-key], [data-scene-anchor], header, footer, section[id], h1, h2, h3, h4')) {
    const target = describeTarget(element);
    if (target && !seen.has(target.selector)) { seen.add(target.selector); result.push(target); }
  }
  return result;
}
export function targetAt(element: Element, mode: PickMode): AnchorTarget | undefined {
  if (element.closest(EDITOR_SELECTOR)) return;
  if ((mode === 'auto' || mode === 'component') && element.matches('[data-component-scroll-zone], [data-component-content-zone]')) {
    const roots = componentLayoutRoots(element).filter(root => root.hasAttribute('data-scene-node') && isPageElement(root));
    if (roots.length === 1) return describeTarget(roots[0]);
  }
  if (mode === 'action') {
    const node = element.closest('button,a,[role="button"],[data-scene-action]');
    return node ? describeTarget(node) : undefined;
  }
  const selector = mode === 'component' ? '[data-scene-node]' : mode === 'item' ? '[data-scene-item]' : mode === 'heading' ? 'h1,h2,h3,h4' : '[data-scene-item],[data-scene-node],[data-scene-key],[data-scene-anchor],h1,h2,h3,h4,section[id],header,footer';
  const node = element.closest(selector);
  return node ? describeTarget(node) : undefined;
}
import { componentLayoutRoots } from '@app/component-layout/ComponentLayout';
