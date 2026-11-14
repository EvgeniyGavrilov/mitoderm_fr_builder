/** Visibility is delivered by the browser; never measure canvas layout in a scroll handler. */
export function observeSceneVisibility(host: HTMLElement, wake: () => void) {
  let visible = true, disposed = false;
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    if (disposed) return;
    const entry = entries.find(item => item.target === host);
    if (!entry || visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    wake();
  });
  observer?.observe(host);
  return {
    get visible() { return visible; },
    dispose() { disposed = true; observer?.disconnect(); },
  };
}
