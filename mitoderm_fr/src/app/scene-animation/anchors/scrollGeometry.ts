import { cssValue, isPageElement } from './targets';

/** Fixed UI can use an explicit normal-flow marker without changing saved selectors. */
export function scrollAnchorGeometry(element: Element): { element: Element; rect: Pick<DOMRect, 'top' | 'height'> } {
  const rect = element.getBoundingClientRect();
  const owner = element.closest('[data-scene-scroll-anchor]');
  if (!owner) return { element, rect };
  const name = owner.getAttribute('data-scene-scroll-anchor')!;
  const selector = `[data-scene-anchor=${cssValue(name)}]`;
  // Prefer the marker in this instance of the site, including nested previews.
  for (let scope = owner.parentElement; scope; scope = scope.parentElement) {
    const markers = [...scope.querySelectorAll(selector)].filter(isPageElement);
    if (!markers.length) continue;
    if (markers.length > 1) throw new Error(`Неоднозначная точка прокрутки «${name}»: найдено ${markers.length}.`);
    const marker = markers[0];
    return { element: marker, rect: { top: marker.getBoundingClientRect().top + rect.top - owner.getBoundingClientRect().top, height: rect.height } };
  }
  throw new Error(`Не найдена точка прокрутки «${name}» для закреплённого элемента.`);
}
