export function sceneResizeDisabled() {
  return new URLSearchParams(window.location.search).has('no-resize');
}
export function createSceneResizeObserver(callback: ResizeObserverCallback) {
  if (typeof ResizeObserver === 'undefined' || sceneResizeDisabled()) return null;
  return new ResizeObserver(callback);
}
