import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SceneLauncher } from './SceneLauncher';
import { createVideoBackdrop, videoBackdropRegion } from './video/backdrop';

afterEach(() => { cleanup(); document.body.innerHTML = ''; vi.restoreAllMocks(); });
const measure = () => act(async () => { fireEvent.scroll(window); await new Promise<void>(resolve => requestAnimationFrame(() => resolve())); });
function scene(id: string) {
  const owner = document.createElement('section'); owner.id = id;
  owner.innerHTML = '<div><canvas></canvas></div><div class="launcher-host"></div>';
  return { owner, host: owner.lastElementChild as HTMLElement, canvas: owner.querySelector('canvas')! };
}
function launcherRects() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return this.classList.contains('scene-editor__launcher-inline') ? new DOMRect(0, 0, 180, 44) : new DOMRect(0, 0, 800, 600);
  });
}
it('keeps two launchers within their own visible sections and opens the correct editor', async () => {
  launcherRects(); const first = scene('first'), second = scene('second');
  document.body.append(first.owner, second.owner);
  let scroll = 0;
  vi.spyOn(first.owner, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, -scroll, 800, 400));
  vi.spyOn(second.owner, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 400 - scroll, 800, 400));
  const openFirst = vi.fn(), openSecond = vi.fn();
  render(<><SceneLauncher host={first.host} sceneId="first"><button onClick={openFirst}>First editor</button></SceneLauncher>
    <SceneLauncher host={second.host} sceneId="second"><button onClick={openSecond}>Second editor</button></SceneLauncher></>);
  const a = screen.getByRole('group', { name: 'Управление сценой first' }), b = screen.getByRole('group', { name: 'Управление сценой second' });
  expect(a.style.top).toBe('344px'); expect(b.style.top).toBe(`${Math.min(800, innerHeight) - 56}px`);
  fireEvent.click(screen.getByRole('button', { name: 'First editor' })); expect(openFirst).toHaveBeenCalledOnce(); expect(openSecond).not.toHaveBeenCalled();
  scroll = 450; await measure(); expect(a).not.toBeVisible(); expect(b).toBeVisible(); expect(b.style.top).toBe('294px');
  fireEvent.click(screen.getByRole('button', { name: 'Second editor' })); expect(openSecond).toHaveBeenCalledOnce();
});
it('uses each video scene scroll range even when both canvas sources are removed from flow', async () => {
  launcherRects(); const first = scene('first'), second = scene('second');
  const main = document.createElement('main'), one = document.createElement('section'), two = document.createElement('section');
  main.append(first.owner, one, second.owner, two); document.body.append(main);
  let scroll = 0;
  vi.spyOn(one, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, -scroll, 800, 1200));
  vi.spyOn(two, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 1200 - scroll, 800, 1200));
  const a = createVideoBackdrop(first.canvas, [one], null, ''), b = createVideoBackdrop(second.canvas, [two], null, '');
  a.update(); b.update();
  const view = render(<><SceneLauncher host={first.host} sceneId="first"><button>First</button></SceneLauncher>
    <SceneLauncher host={second.host} sceneId="second"><button>Second</button></SceneLauncher></>);
  const launchers = document.querySelectorAll<HTMLElement>('[data-scene-launcher]');
  expect(launchers[0]).toBeVisible(); expect(launchers[1]).not.toBeVisible();
  scroll = 1000; await measure(); expect(launchers[0].style.top).toBe('144px'); expect(launchers[1]).toBeVisible();
  scroll = 1300; await measure(); expect(launchers[0]).not.toBeVisible(); expect(launchers[1]).toBeVisible();
  view.unmount(); a.dispose(); b.dispose();
  expect(videoBackdropRegion(first.host)).toBeUndefined(); expect(videoBackdropRegion(second.host)).toBeUndefined();
  expect(document.querySelector('[data-scene-launcher]')).toBeNull();
});
