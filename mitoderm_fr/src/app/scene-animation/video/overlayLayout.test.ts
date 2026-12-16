import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import { createVideo } from './model';
import { controlVideoOverlayLayout } from './overlayLayout';

beforeEach(() => {
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('scrollX', 0);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('shows timed components in native absolute overlays without transforms or scroll tracks', () => {
  document.body.innerHTML = '<div><canvas></canvas></div><section id="first"></section><section id="last"></section>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!;
  vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => ({ top: -window.scrollY, left: 100, width: 600, height: 300, bottom: 300 - window.scrollY, right: 700 } as DOMRect));
  const config = { ...createVideo('/test.mp4', 'Player', 10), autoplay: true, contentMode: 'switch' as const };
  config.anchors[0].selector = '#first';
  config.anchors[1] = { ...config.anchors[1], selector: '#last', time: 5, autoplay: true };
  const first = document.querySelector('#first')!.parentElement!, last = document.querySelector('#last')!.parentElement!;
  const layout = controlVideoOverlayLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(0);
    expect(first.style.position).toBe('absolute');
    expect(first.style.top).toBe('0px');
    expect(first.style.left).toBe('100px');
    expect(first.style.width).toBe('600px');
    expect(first.style.height).toBe('300px');
    expect(first.style.transform).toBe('none');
    expect(first.style.visibility).toBe('visible');
    expect(first.parentElement!.style.display).toBe('contents');
    expect(first.parentElement!.style.height).toBe('');
    expect(last.style.visibility).toBe('hidden');
    expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
    const styles = vi.spyOn(window, 'getComputedStyle'); styles.mockClear();
    layout.syncContent(1);
    expect(styles).not.toHaveBeenCalled();
    layout.syncContent(5);
    expect(first.style.visibility).toBe('visible');
    expect(first.inert).toBeTruthy();
    expect(last.style.visibility).toBe('visible');
    expect(last.inert).toBeFalsy();
    expect(last.style.zIndex).toBe('2');
    expect(layout.autoplaySlide()).toBe(document.querySelector('#last'));
    window.scrollY = 1370; document.documentElement.scrollTop = 1370;
    layout.syncContent(5);
    expect(last.style.top).toBe('0px');
    expect(last.style.transform).toBe('none');
    expect(layout.autoplaySlide()).toBeUndefined();
  } finally { layout.dispose(); }
  expect(first.style.position).toBe('');
  expect(first.style.visibility).toBe('');
  expect(first.parentElement!.style.height).toBe('');
});

it('hides a nested overlay with its owner and stacks it above the owner scene', () => {
  document.body.innerHTML = '<section id="owned" data-scene-player-owned="true"><div><canvas></canvas></div></section><section id="anchor"></section>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!, owner = document.querySelector('#owned')!, ownerZone = owner.parentElement!;
  ownerZone.style.zIndex = '2'; ownerZone.style.visibility = 'hidden';
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ top: 0, left: 0, width: 600, height: 300, bottom: 300, right: 600 } as DOMRect);
  const config = createVideo('/test.mp4', 'Nested', 10);
  config.anchors[0] = { ...config.anchors[0], selector: '#anchor', autoplay: true };
  const viewport = document.querySelector('#anchor')!.parentElement!;
  const layout = controlVideoOverlayLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(0);
    expect(viewport.style.visibility).toBe('hidden');
    expect(layout.autoplaySlide()).toBeUndefined();
    ownerZone.style.visibility = 'visible';
    layout.refresh();
    expect(viewport.style.visibility).toBe('visible');
    expect(viewport.style.zIndex).toBe('3');
    expect(layout.autoplaySlide()).toBe(document.querySelector('#anchor'));
    expect(layout.autoplayBlocks).toEqual([document.querySelector('#anchor')]);
  } finally { layout.dispose(); }
});

it('preserves the CSS scene height when the measured viewport height changes', () => {
  document.body.innerHTML = '<div data-scene-canvas data-scene-height="100vh"><canvas></canvas></div><section id="anchor"></section>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!;
  let height = 844;
  vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => ({ top: 0, left: 0, width: 390, height, bottom: height, right: 390 } as DOMRect));
  const config = createVideo('/test.mp4', 'Player', 10);
  config.anchors[0].selector = '#anchor';
  const viewport = document.querySelector('#anchor')!.parentElement!;
  const layout = controlVideoOverlayLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(0);
    expect(viewport.style.height).toBe('100vh');
    expect(viewport.style.maxHeight).toBe('100vh');
    height = 700; layout.refresh();
    expect(viewport.style.height).toBe('100vh');
    expect(viewport.style.maxHeight).toBe('100vh');
  } finally { layout.dispose(); }
});
