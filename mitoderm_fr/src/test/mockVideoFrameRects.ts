import { vi } from 'vitest';
/** jsdom has no sticky/layout engine. Reuse each test's explicit section origin for its new track. */
export function mockVideoFrameRects() {
  const original = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute('data-scene-video-section')) {
      const element = this.firstElementChild?.firstElementChild as HTMLElement | null;
      if (element) {
        const rect = element.getBoundingClientRect();
        return { ...rect, top: rect.top, left: rect.left ?? 0, width: rect.width ?? 1000, height: parseFloat(this.style.height) || 0, bottom: rect.top + (parseFloat(this.style.height) || 0) } as DOMRect;
      }
    }
    return original.call(this);
  });
}

/** Explicit fixture equivalent of the React-owned ComponentScrollZones structure. */
export function addComponentZoneFixtures(root: ParentNode = document) {
  root.querySelectorAll('section').forEach(element => {
    const track = document.createElement('mito-scroll-zone'), content = document.createElement('mito-content-zone');
    track.dataset.componentScrollZone = ''; content.dataset.componentContentZone = '';
    track.style.display = content.style.display = 'contents';
    element.replaceWith(track); track.append(content); content.append(element);
  });
}
