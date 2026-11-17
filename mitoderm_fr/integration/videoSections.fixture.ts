import { controlVideoLayout } from '../src/app/scene-animation/video/layout';
import { createVideo, timeAtDistance } from '../src/app/scene-animation/video/model';
import { independentSectionChecks } from './independentSections.fixture';

// Actual browser geometry: jsdom cannot detect a sticky window leaving too early.
const results: { name: string; error?: string }[] = [];
function assert(condition: boolean, message: string) { if (!condition) throw new Error(message); }
for (const finalInterval of [false, true]) for (const contentMode of ['continuous', 'switch'] as const) for (const nested of [false, true]) for (const distance of [2400, 300, 800]) {
  const name = `${finalInterval ? 'final interval' : 'legacy endpoint'}, ${contentMode}, ${nested ? 'container' : 'page'} scroll, distance=${distance}`;
  let layout: ReturnType<typeof controlVideoLayout> | undefined;
  try {
    document.body.innerHTML = '<main id="story"></main>';
    const story = document.getElementById('story')!;
    if (nested) Object.assign(story.style, { height: '800px', overflowY: 'auto' });
    const sections: HTMLElement[] = [], windows: HTMLElement[] = [];
    for (let i = 0; i < 3; i++) {
      const track = document.createElement('mito-scroll-zone'), content = document.createElement('mito-content-zone'), section = document.createElement('section');
      track.dataset.componentScrollZone = ''; content.dataset.componentContentZone = '';
      track.style.display = content.style.display = 'contents';
      section.id = `section-${i}`;
      section.className = 'component-cef287-placeholder';
      section.style.cssText = 'max-width:48rem;margin-inline:auto;padding:50vh 1.5rem;font-size:1.125rem;line-height:1.8;overflow-wrap:anywhere';
      section.innerHTML = '<span data-text-start style="display:block;height:1px"></span>' + Array.from({ length: 16 }, (_, n) => `<p>Paragraph ${n}: ${'Text for scrolling with the video. '.repeat(12)}</p>`).join('') + `<input value="keep-${i}"><span data-text-end style="display:block;height:1px"></span>`;
      content.append(section); track.append(content); story.append(track);
      sections.push(section); windows.push(content);
    }
    const after = document.createElement('footer'); after.style.height = '2000px'; story.append(after);
    const config = createVideo('/test.mp4', 'Test', (finalInterval ? 3 : 2) * distance / 300);
    config.contentMode = contentMode;
    config.anchors = sections.map((section, i) => ({ id: section.id, name: section.id, selector: `#${section.id}`, time: i * distance / 300, hold: 0, zIndex: i === 0 ? 10 : 0 }));
    const scroll = (y: number) => nested ? story.scrollTo(0, y) : window.scrollTo(0, y);
    scroll(0);
    layout = controlVideoLayout(config, () => {});
    function check(height: number) {
      if (nested) story.style.height = `${height}px`;
      layout!.refresh(); scroll(0);
      const origin = layout!.tracks[0].getBoundingClientRect().top;
      assert(Math.abs(layout!.tracks[1].getBoundingClientRect().top - origin - distance) < 1, 'anchor spacing changed');
      const contentHeight = () => Math.max(height, windows[0].scrollHeight);
      const transition = Math.round(distance * (1 - height / (2 * contentHeight())));
      if (contentMode === 'switch' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // Enter, stop scrolling, and advance animation time only. Repeat after
        // leaving the anchor to cover re-entry in the reverse direction.
        for (let entry = 0; entry < 2; entry++) {
          layout!.syncContent(config.end); getComputedStyle(sections[0]).opacity;
          scroll(0); layout!.syncContent(0);
          const animation = sections[0].getAnimations()[0];
          assert(!!animation, 'anchor entry did not start a timed fade');
          animation.pause(); animation.currentTime = 0;
          assert(Number(getComputedStyle(sections[0]).opacity) === 0, 'entry did not start transparent');
          animation.currentTime = 150;
          const middle = Number(getComputedStyle(sections[0]).opacity);
          assert(middle > 0 && middle < 1, 'entry fade does not advance without scrolling');
          animation.finish();
          assert(Number(getComputedStyle(sections[0]).opacity) === 1, 'entry does not finish at zero scroll progress');
        }
      }
      // Native compositor scrolling must not first move the text and then be
      // undone by the following JS animation frame (visible as a backward flash).
      scroll(distance / 2); layout!.syncContent(distance / 600);
      const beforeNativeScroll = windows[0].getBoundingClientRect().top;
      scroll(distance / 2 + 20);
      assert(Math.abs(windows[0].getBoundingClientRect().top - beforeNativeScroll) < 1, 'native scroll moved the content before the shared presentation frame');
      for (const y of [0, distance * .05, distance / 2, transition, distance * .95, distance - 1, distance, distance + 1, 2 * distance, distance, transition, distance * .05, 0]) {
        scroll(y);
        const actual = nested ? story.scrollTop : window.scrollY;
        layout!.syncContent(actual / 300);
        const active = Math.min(2, Math.floor(actual / distance));
        sections[active].getAnimations().forEach(animation => animation.finish());
        const viewportTop = nested ? story.getBoundingClientRect().top + story.clientTop : 0;
        assert(windows.every(node => getComputedStyle(node).overflowY === 'hidden'), 'native inner scrolling enabled');
        assert(windows.every(node => !node.style.opacity && !node.style.visibility), 'content was hidden at an anchor');
        assert(windows.every(node => Math.abs(node.getBoundingClientRect().height - height) < 1), 'content window is not viewport height');
        if (active < 2) {
          const progress = (actual - active * distance) / distance;
          const opacity = Number(getComputedStyle(sections[active]).opacity);
          const expectedOpacity = contentMode === 'switch' && !matchMedia('(prefers-reduced-motion: reduce)').matches
            ? Math.max(0, Math.min(1, (1 - progress) * 10)) : 1;
          assert(Math.abs(opacity - expectedOpacity) < .001, 'component CSS opacity does not follow anchor progress');
          const travel = progress * (contentMode === 'switch' ? Math.max(0, windows[active].scrollHeight - height) : Math.max(height, windows[active].scrollHeight));
          const expectedScroll = Math.min(travel, windows[active].scrollHeight - height);
          assert(Math.abs(windows[active].scrollTop - expectedScroll) <= 1, 'content scroll does not follow the virtual flow');
          const current = windows[active].getBoundingClientRect();
          const next = windows[active + 1].getBoundingClientRect();
          if (contentMode === 'switch') {
            assert(Math.abs(current.top - viewportTop) < 1, 'active window moved before the next anchor');
            assert(windows.every((node, index) => index === active || node.inert), 'inactive anchor remains interactive');
          } else if (travel > windows[active].scrollHeight - height) {
            assert(Math.abs(current.bottom - next.top) < 1, 'outgoing and incoming windows are not contiguous');
            assert(current.top < viewportTop, 'outgoing window did not leave smoothly');
            assert(next.top > viewportTop, 'incoming window jumped to the top');
          }
        }
        if (y === distance) {
          const rect = windows[1].getBoundingClientRect();
          const first = sections[1].querySelector('[data-text-start]')!.getBoundingClientRect();
          assert(Math.abs(rect.top - viewportTop) < 1, 'next anchor did not reach the top');
          assert(Math.abs(first.top - rect.top - parseFloat(getComputedStyle(sections[1]).paddingTop)) <= 1, 'top padding was lost');
          assert(windows[0].getBoundingClientRect().bottom <= viewportTop + 1, 'previous window did not leave the screen');
        }
      }
      for (let i = 0; i < 2; i++) assert(layout!.tracks[i].getBoundingClientRect().bottom <= layout!.tracks[i + 1].getBoundingClientRect().top + .5, 'scroll zones overlap');
      if (finalInterval) {
        assert(Math.abs(layout!.tracks[2].getBoundingClientRect().height - distance - height) <= 1, 'final interval did not reserve scroll plus viewport exit');
        for (const progress of [0, .25, .5, 1, .5, 0, 1]) {
          scroll(2 * distance + distance * progress);
          const actual = nested ? story.scrollTop : window.scrollY;
          const local = (actual - 2 * distance) / distance;
          const time = timeAtDistance(config, layout!.distance());
          assert(Math.abs(time - (2 + local) * distance / 300) < .001, 'last section does not seek through the remaining video');
          layout!.syncContent(time);
          assert(Math.abs(windows[2].scrollTop - Math.max(0, windows[2].scrollHeight - height) * local) <= 1, 'last content did not scroll with final interval');
          const viewportTop = nested ? story.getBoundingClientRect().top + story.clientTop : 0;
          assert(Math.abs(windows[2].getBoundingClientRect().top - viewportTop) < 1, 'final content left before video completed');
        }
        const endpoint = layout!.scrollDriver.route().at(-1)!;
        assert(endpoint.time === config.end && endpoint.resetOnEnter === true, 'missing terminal speed-limit boundary');
        for (const exit of [height / 2, height, height / 2, 0]) {
          scroll(3 * distance + exit); layout!.syncContent(timeAtDistance(config, layout!.distance()));
          assert(timeAtDistance(config, layout!.distance()) === config.end, 'video time escaped the independent end');
          assert(windows[2].getBoundingClientRect().bottom <= after.getBoundingClientRect().top + 1, 'last window overlaps following content');
        }
        return;
      }
      const lastHeight = Math.max(height, windows[2].scrollHeight);
      assert(Math.abs(layout!.tracks[2].getBoundingClientRect().height - lastHeight) <= 1, 'terminal track does not reserve the full content height before the footer');
      for (const tail of [0, lastHeight / 2, lastHeight - height, lastHeight - height / 2, lastHeight, lastHeight / 2, 0]) {
        scroll(2 * distance + tail);
        layout!.syncContent(config.end);
        const actualTail = (nested ? story.scrollTop : window.scrollY) - 2 * distance;
        const expectedScroll = Math.min(actualTail, lastHeight - height);
        assert(Math.abs(windows[2].scrollTop - expectedScroll) <= 1, 'terminal text stopped scrolling at video end');
        assert(windows[2].getBoundingClientRect().bottom <= after.getBoundingClientRect().top + 1, 'terminal window overlaps the footer');
        assert(layout!.distance() === 2 * distance, 'terminal content advanced the video beyond its last anchor');
      }
      // A lagging smoothed text window must not draw over the real footer.
      scroll(2 * distance + lastHeight - height / 2);
      assert(layout!.syncContent(config.end, 16, 160), 'terminal smoothing did not start');
      const rect = windows[2].getBoundingClientRect();
      const inset = windows[2].style.clipPath.match(/[-\d.]+/g)!.map(Number);
      assert(rect.bottom - (inset[2] ?? inset[0]) <= after.getBoundingClientRect().top + 1, 'smoothed terminal text overlaps footer');
      assert(!layout!.syncContent(config.end, 2000, 160), 'smoothing did not settle');
    }
    check(nested ? 800 : window.innerHeight);
    story.style.width = '420px';
    check(nested ? 500 : window.innerHeight);
    layout.dispose();
    assert(document.querySelectorAll('[data-component-scroll-zone]').length === 3, 'cleanup removed React zones');
    assert(!document.querySelector('[data-scene-video-section]'), 'cleanup retained active layout');
    assert(windows.every(node => !node.inert && !node.style.opacity && !node.style.marginBottom), 'cleanup retained presentation styles');
    assert((document.querySelector('input') as HTMLInputElement).value === 'keep-0', 'cleanup lost content state');
    assert(sections.every(section => getComputedStyle(section).opacity === '1'), 'component fade remains after disabling video');
    results.push({ name });
  } catch (error) { results.push({ name, error: String(error) }); }
  finally { layout?.dispose(); }
}
results.push(...independentSectionChecks());
document.body.innerHTML = '<pre id="result"></pre>';
document.getElementById('result')!.textContent = JSON.stringify(results);
