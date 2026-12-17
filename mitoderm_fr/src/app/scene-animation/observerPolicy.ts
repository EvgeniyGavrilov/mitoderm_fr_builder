export function sceneResizeDisabled() {
  return new URLSearchParams(window.location.search).has('no-resize');
}
export function createSceneResizeObserver(callback: ResizeObserverCallback) {
  if (typeof ResizeObserver === 'undefined' || sceneResizeDisabled()) return null;
  return new ResizeObserver(callback);
}
export function createSceneWidthResizeObserver(callback: ResizeObserverCallback) {
  const widths = new WeakMap<Element, number>();
  return createSceneResizeObserver((entries, observer) => {
    const changed = entries.filter(entry => {
      const previous = widths.get(entry.target), width = entry.contentRect.width;
      widths.set(entry.target, width);
      return previous !== undefined && previous !== width;
    });
    if (changed.length) callback(changed, observer);
  });
}
