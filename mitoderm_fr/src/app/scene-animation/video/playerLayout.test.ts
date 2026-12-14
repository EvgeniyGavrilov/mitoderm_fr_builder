import { afterEach, expect, it, vi } from 'vitest';
import { addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import { createVideo } from './model';
import { controlVideoPlayerLayout } from './playerLayout';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

it.each(['continuous', 'switch'] as const)('keeps %s content inside the player while the page scrolls independently', mode => {
  document.body.innerHTML = '<div id="player"><canvas></canvas></div><section id="first"></section><section id="last"></section><footer>After player</footer>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!, host = canvas.parentElement!;
  let top = 200;
  vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => ({ top, left: 100, width: 600, height: 300, bottom: top + 300, right: 700 } as DOMRect));
  const first = document.querySelector<HTMLElement>('#first')!, last = document.querySelector<HTMLElement>('#last')!;
  const firstWindow = first.parentElement!, lastWindow = last.parentElement!;
  Object.defineProperty(firstWindow, 'scrollHeight', { value: 600 });
  Object.defineProperty(lastWindow, 'scrollHeight', { value: 600 });
  const original = document.body.innerHTML, scroll = vi.spyOn(window, 'scrollTo');
  const config = { ...createVideo('/test.mp4', 'Player', 10), autoplay: true, contentMode: mode,
    anchors: [{ id: 'first', name: 'First', selector: '#first', time: 0, hold: 0 }, { id: 'last', name: 'Last', selector: '#last', time: 5, hold: 0 }] };
  const layout = controlVideoPlayerLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(0);
    expect(canvas.parentElement).toBe(host);
    expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
    expect(firstWindow.style.width).toBe('600px'); expect(firstWindow.style.height).toBe('300px');
    expect(firstWindow.style.left).toBe('100px'); expect(firstWindow.style.transform).toBe('translateY(200px)');
    expect(firstWindow.parentElement!.style.display).toBe('contents');
    expect(firstWindow.parentElement!.style.height).toBe('');
    layout.syncContent(2.5);
    const innerScroll = firstWindow.scrollTop;
    expect(innerScroll).toBeGreaterThan(0);
    top = -400; layout.syncContent(2.5);
    expect(firstWindow.scrollTop).toBe(innerScroll);
    expect(firstWindow.style.visibility).toBe('hidden');
    top = 100; layout.syncContent(5);
    expect(lastWindow.style.transform).toBe('translateY(100px)');
    expect(lastWindow.inert).toBeFalsy();
    expect(lastWindow.style.visibility).not.toBe('hidden');
    layout.syncContent(10);
    expect(lastWindow.scrollTop).toBe(300); expect(lastWindow.inert).toBeFalsy();
    expect(scroll).not.toHaveBeenCalled();
  } finally { layout.dispose(); }
  expect(document.body.innerHTML).toBe(original);
});

it('shows the assigned scene on screen when the final anchor equals the video end', () => {
  document.body.innerHTML = '<canvas></canvas><section id="first"></section><section id="last"></section>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ top: 0, left: 0, width: 600, height: 300, bottom: 300 } as DOMRect);
  const config = { ...createVideo('/test.mp4', 'Player', 10), autoplay: true, contentMode: 'switch' as const };
  config.anchors[0].selector = '#first';
  config.anchors[1] = { ...config.anchors[1], selector: '#last', autoplay: true };
  const viewport = document.querySelector('#last')!.parentElement!;
  const layout = controlVideoPlayerLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(0);
    layout.syncContent(10);
    expect(layout.autoplaySlide()).toBe(document.querySelector('#last'));
    expect(viewport.style.transform).toBe('translateY(0px)');
    expect(viewport.style.clipPath).toBe('inset(0px 0px 0px 0px)');
    expect(viewport.inert).toBeFalsy();
  } finally { layout.dispose(); }
});

it('shows a single assigned component only when its anchor time is reached', () => {
  document.body.innerHTML = '<canvas></canvas><section id="only"></section>';
  addComponentZoneFixtures();
  const canvas = document.querySelector('canvas')!;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ top: 0, left: 0, width: 600, height: 300, bottom: 300 } as DOMRect);
  const config = createVideo('/test.mp4', 'Player', 10);
  config.anchors[1] = { ...config.anchors[1], time: 5, selector: '#only' };
  const viewport = document.querySelector('#only')!.parentElement!;
  const layout = controlVideoPlayerLayout(config, vi.fn(), canvas);
  try {
    layout.syncContent(2); expect(viewport.inert).toBe(true);
    layout.syncContent(5); expect(viewport.inert).toBeFalsy();
  } finally { layout.dispose(); }
});
