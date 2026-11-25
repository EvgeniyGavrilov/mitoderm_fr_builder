import { afterEach, expect, it } from 'vitest';
import { anchorHash, findHashAnchor, findNavigationAnchor, stepAnchorScroll } from './anchorNavigation';
import type { VideoAnchor } from './model';
afterEach(() => { document.body.innerHTML = ''; });
it('moves at a configured speed in both directions and stops exactly at the destination', () => {
  expect(stepAnchorScroll(0, 3000, 1000, 50)).toBe(50);
  expect(stepAnchorScroll(3000, 0, 2000, 50)).toBe(2900);
  expect(stepAnchorScroll(2990, 3000, 1000, 50)).toBe(3000);
  expect(stepAnchorScroll(0, 3000, 1000, 10000)).toBe(64); // No tab-resume jump.
});
it('matches clicks on button children, prefers the closest binding and ignores editing and modified clicks', () => {
  document.body.innerHTML = '<div id="outer"><button id="go"><span>Go</span></button></div><div class="scene-editor"><button id="edit">Edit</button></div>';
  const anchors: VideoAnchor[] = ['outer', 'go', 'edit'].map(id => ({ id, name: id, time: 0, selector: '#section', hold: 0, navigation: { selector: `#${id}`, speed: 1200, freezeVideo: false } }));
  const click = (selector: string, options: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...options });
    document.querySelector(selector)!.dispatchEvent(event); return event;
  };
  expect(findNavigationAnchor(click('#go span'), anchors)?.id).toBe('go');
  expect(findNavigationAnchor(click('#go', { ctrlKey: true }), anchors)).toBeUndefined();
  expect(findNavigationAnchor(click('#edit'), anchors)).toBeUndefined();
  document.querySelector('#go')!.setAttribute('disabled', '');
  expect(findNavigationAnchor(click('#go'), anchors)).toBeUndefined();
});
it('uses a real section id for share links and falls back to the stable video anchor id', () => {
  document.body.innerHTML = '<section id="section-id"></section>';
  const anchor: VideoAnchor = { id: 'video-start', name: 'Start', time: 0, selector: '#section-id', hold: 0 };
  expect(anchorHash(anchor)).toBe('section-id');
  expect(findHashAnchor('#section-id', [anchor])?.id).toBe('video-start');
  expect(findHashAnchor('#video-start', [anchor])?.id).toBe('video-start');
  expect(anchorHash({ ...anchor, selector: '' })).toBe('video-start');
});
