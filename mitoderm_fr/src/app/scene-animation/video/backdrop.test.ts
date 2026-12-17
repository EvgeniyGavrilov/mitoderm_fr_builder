import { afterEach, expect, it, vi } from 'vitest';
import { addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import { createVideoBackdrop, videoBackdropViewport, VIDEO_VIEWPORT_EVENT } from './backdrop';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });
function setup() {
  document.body.innerHTML = '<main><section id="component" style="height:100vh"><div id="host"><canvas></canvas></div><button>Editor</button></section><section id="a"></section><section id="b"></section></main>';
  const canvas = document.querySelector('canvas')!, source = document.querySelector<HTMLElement>('#component')!, parent = source.parentElement!;
  const blocks = ['a', 'b'].map(id => document.getElementById(id)!);
  vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue({ left: 20, top: 0, width: 900, bottom: 3000 } as DOMRect);
  let scroll = 0;
  vi.spyOn(blocks[0], 'getBoundingClientRect').mockImplementation(() => ({ top: -scroll, bottom: 2000 - scroll } as DOMRect));
  vi.spyOn(blocks[1], 'getBoundingClientRect').mockImplementation(() => ({ top: 2000 - scroll, bottom: 2800 - scroll } as DOMRect));
  return { canvas, source, parent, blocks, scroll: (value: number) => { scroll = value; } };
}
it('mounts only the renderer canvas behind ordinary sections, removes its original flow space and restores everything', () => {
  const { canvas, source, parent, blocks, scroll } = setup(); const host = canvas.parentElement!;
  const resized = vi.fn(); canvas.addEventListener(VIDEO_VIEWPORT_EVENT, resized);
  const backdrop = createVideoBackdrop(canvas, blocks, null, 'custom-video'); backdrop.update();
  const layer = parent.querySelector<HTMLElement>('[data-scene-video-backdrop]')!;
  expect(layer).toContainElement(canvas); expect(layer.classList.contains('custom-video')).toBe(true);
  expect(source.parentElement).toBe(parent); expect(source.style.position).toBe('absolute');
  expect(source.querySelector('button')).toHaveTextContent('Editor');
  expect(layer.style.position).toBe('fixed'); expect(layer.style.pointerEvents).toBe('none');
  expect(videoBackdropViewport(canvas)).toMatchObject({ width: 900, height: window.innerHeight, visible: true });
  scroll(3000); backdrop.update(); expect(videoBackdropViewport(canvas)?.visible).toBe(false);
  backdrop.update(true); expect(videoBackdropViewport(canvas)?.visible).toBe(true);
  scroll(0); backdrop.update(); expect(videoBackdropViewport(canvas)?.visible).toBe(true);
  backdrop.dispose(); expect(canvas.parentElement).toBe(host); expect(source.style.position).toBe('');
  expect(source.style.height).toBe('100vh'); expect(parent.style.isolation).toBe('');
  expect(videoBackdropViewport(canvas)).toBeUndefined(); expect(layer.isConnected).toBe(false);
  expect(resized).toHaveBeenCalled();
});
it('follows a nested scroll viewport and clips it to the visible browser window', () => {
  const { canvas, parent, blocks } = setup();
  Object.defineProperties(parent, { clientWidth: { value: 600 }, clientHeight: { value: 400 } });
  vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue({ left: 40, top: 100, width: 600, bottom: 500 } as DOMRect);
  const backdrop = createVideoBackdrop(canvas, blocks, parent, ''); backdrop.update();
  const layer = canvas.parentElement!;
  expect(layer.style.left).toBe('40px'); expect(layer.style.top).toBe('100px');
  expect(videoBackdropViewport(canvas)).toMatchObject({ width: 600, height: 400 });
  backdrop.dispose();
});
it('can extend the backdrop above the first anchor while preserving its end boundary', () => {
  const { canvas, blocks, scroll } = setup();
  vi.spyOn(blocks[0], 'getBoundingClientRect').mockImplementation(() => ({ top: 150, bottom: 2000 } as DOMRect));
  const backdrop = createVideoBackdrop(canvas, blocks, null, '', false, true);
  backdrop.update();
  expect(canvas.parentElement!.style.clipPath).toBe('inset(0px 0px 0px 0px)');
  scroll(3000); backdrop.update();
  expect(videoBackdropViewport(canvas)?.visible).toBe(false);
  backdrop.dispose();
});
it('measures the real parent through neutral zones and releases the canvas source zone', () => {
  const { canvas, parent, blocks, source } = setup();
  addComponentZoneFixtures(parent);
  const sourceZone = source.closest<HTMLElement>('[data-component-scroll-zone]')!;
  const tracks = blocks.map(block => block.closest<HTMLElement>('[data-component-scroll-zone]')!);
  const neutral = document.createElement('mito-content-zone'); neutral.style.display = 'contents';
  parent.append(neutral); neutral.append(sourceZone, ...tracks);
  const backdrop = createVideoBackdrop(canvas, tracks, null, ''); backdrop.update(true);
  expect(videoBackdropViewport(canvas)?.width).toBe(900);
  expect(canvas.parentElement!.parentElement).toBe(parent);
  expect(sourceZone.style.position).toBe('absolute'); expect(sourceZone.style.display).toBe('block');
  backdrop.dispose();
  expect(sourceZone.style.display).toBe('contents'); expect(sourceZone.style.position).toBe('');
  expect(source.closest('[data-component-scroll-zone]')).toBe(sourceZone);
});
it('validates before touching the component and preserves external style changes during cleanup', () => {
  const { canvas, source, parent, blocks } = setup();
  parent.style.transform = 'translateX(10px)';
  expect(() => createVideoBackdrop(canvas, blocks, null, '')).toThrow('transform');
  expect(source.style.position).toBe(''); parent.style.transform = '';
  const backdrop = createVideoBackdrop(canvas, blocks, null, '');
  source.style.position = 'relative'; backdrop.dispose(); expect(source.style.position).toBe('relative');
});
it('keeps shared parent styles until both video layers have been disposed', () => {
  const { canvas, parent, blocks } = setup();
  const source2 = document.createElement('section'), canvas2 = document.createElement('canvas');
  source2.appendChild(canvas2); parent.insertBefore(source2, blocks[0]);
  const first = createVideoBackdrop(canvas, blocks, null, ''), second = createVideoBackdrop(canvas2, blocks, null, '');
  first.dispose(); expect(parent.style.isolation).toBe('isolate'); expect(parent.style.position).toBe('relative');
  second.dispose(); expect(parent.style.isolation).toBe(''); expect(parent.style.position).toBe('');
});
it.each([false, true])('uses sticky exit only when enabled (%s)', stickyExit => {
  const { canvas, blocks, scroll } = setup();
  const backdrop = createVideoBackdrop(canvas, blocks, null, '', stickyExit);
  const height = window.innerHeight;
  scroll(2800 - height + 100); backdrop.update();
  expect(canvas.parentElement!.style.top).toBe(stickyExit ? '-100px' : '0px');
  expect(canvas.parentElement!.style.height).toBe(`${height}px`);
  expect(canvas.parentElement!.style.clipPath).toBe(stickyExit ? 'inset(100px 0px 0px 0px)' : 'inset(0px 0px 100px 0px)');
  scroll(1000); backdrop.update(); expect(canvas.parentElement!.style.top).toBe('0px');
  backdrop.dispose();
});

it('keeps the scene backdrop fixed and does not emit resize for browser chrome height changes', () => {
  vi.stubGlobal('innerHeight', 800);
  const { canvas, blocks } = setup();
  const listener = vi.fn(); canvas.addEventListener(VIDEO_VIEWPORT_EVENT, listener);
  const backdrop = createVideoBackdrop(canvas, blocks, null, '', false, false, undefined, 800);
  try {
    backdrop.update(); listener.mockClear();
    vi.stubGlobal('innerHeight', 700); backdrop.update();
    expect(canvas.parentElement!.style.height).toBe('800px');
    expect(videoBackdropViewport(canvas)?.height).toBe(800);
    expect(listener).not.toHaveBeenCalled();
  } finally { backdrop.dispose(); vi.unstubAllGlobals(); }
});
