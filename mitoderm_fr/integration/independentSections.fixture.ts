import { controlVideoLayout } from '../src/app/scene-animation/video/layout';
import { createVideo, timeAtDistance } from '../src/app/scene-animation/video/model';
import { limitScrollStep } from '../src/app/scene-animation/video/scrollLimit';

export function independentSectionChecks() {
  const results: { name: string; error?: string }[] = [];
  const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
  for (const limitWait of [false, true]) for (const mode of ['continuous', 'switch'] as const) for (const nested of [false, true]) for (const speed of [.5, 2]) {
    const name = `independent ${mode}, ${nested ? 'container' : 'page'}, speed=${speed}, wait cap=${limitWait}`;
    let layout: ReturnType<typeof controlVideoLayout> | undefined;
    try {
      document.body.innerHTML = '<main id="independent-story"></main>';
      const story = document.getElementById('independent-story')!;
      if (nested) Object.assign(story.style, { height: '800px', overflowY: 'auto' });
      const windows: HTMLElement[] = [], sections: HTMLElement[] = [];
      for (let i = 0; i < 3; i++) {
        const track = document.createElement('mito-scroll-zone'), content = document.createElement('mito-content-zone'), section = document.createElement('section');
        track.dataset.componentScrollZone = ''; content.dataset.componentContentZone = '';
        track.style.display = content.style.display = 'contents';
        section.id = `independent-${i}`; section.style.height = `${[3200, 1000, 2400][i]}px`;
        section.innerHTML = `<input value="keep-${i}"><p>Content ${i}</p>`;
        content.append(section); track.append(content); story.append(track); windows.push(content); sections.push(section);
      }
      const footer = document.createElement('footer'); footer.style.height = '2000px'; story.append(footer);
      const config = { ...createVideo('/test.mp4', 'Test', 8), independentContentScroll: true, contentScrollSpeed: speed, contentMode: mode, limitContentWhileVideoWaits: limitWait,
        anchors: sections.map((section, i) => ({ id: section.id, name: section.id, selector: `#${section.id}`, time: [0, 2, 6][i], hold: 0 })) };
      const readScroll = () => nested ? story.scrollTop : window.scrollY;
      const scroll = (top: number) => nested ? story.scrollTo(0, top) : window.scrollTo(0, top);
      scroll(0); layout = controlVideoLayout(config, () => {});
      function check() {
        layout!.refresh(); scroll(0);
        const height = nested ? story.clientHeight : innerHeight;
        const viewportTop = nested ? story.getBoundingClientRect().top + story.clientTop : 0;
        const origins = layout!.tracks.map(track => track.getBoundingClientRect().top - viewportTop);
        const durations = [2, 4, 2];
        for (let i = 0; i < 3; i++) {
          assert(Math.abs(layout!.anchorPosition(config.anchors[i].id)! - origins[i]) <= 1, 'navigation ignored physical anchor distance');
        }
        assert(layout!.anchorPosition('removed-anchor') === null, 'navigation retained a removed anchor');
        for (let i = 0; i < 3; i++) {
          const range = Math.max(0, windows[i].scrollHeight - height), videoDistance = durations[i] * 300;
          const ready = Math.max(videoDistance, range / speed), exit = mode === 'continuous' || i === 2 ? height : 0;
          assert(Math.abs(layout!.tracks[i].getBoundingClientRect().height - ready - exit) <= 1, 'section height does not wait for both paths');
          for (const local of [0, videoDistance / 2, videoDistance, ready * .75, ready - 1, ready * .25, 0]) {
            // Integer browser scroll positions may round a fractional boundary up.
            scroll(origins[i] + Math.floor(Math.min(local, ready - 1)));
            const actualLocal = readScroll() - origins[i];
            const expectedTime = config.anchors[i].time + Math.min(videoDistance, Math.max(0, actualLocal)) / 300;
            const time = timeAtDistance(config, layout!.distance()); layout!.syncContent(time);
            assert(Math.abs(time - expectedTime) < .005, 'video was stretched to match text instead of waiting');
            assert(Math.abs(windows[i].scrollTop - Math.min(range, Math.max(0, actualLocal) * speed)) <= 1, 'content did not keep configured speed');
            assert(Math.abs(windows[i].getBoundingClientRect().top - viewportTop) <= 1, 'waiting content left its window');
            assert(windows[i].dataset.sceneAnchorState === 'active', 'video end prematurely changed content state');
            if (i < 2) assert(windows[i + 1].dataset.sceneAnchorState === 'before', 'next component activated before both finished');
          }
          if (mode === 'continuous' && i < 2) {
            scroll(origins[i] + ready + height / 2); layout!.syncContent(timeAtDistance(config, layout!.distance()));
            const current = windows[i].getBoundingClientRect(), next = windows[i + 1].getBoundingClientRect();
            assert(Math.abs(current.bottom - next.top) <= 1, 'continuous transition overlaps or leaves a gap');
          }
        }
        const route = layout!.scrollDriver.route();
        // The first video finishes at 600 px; its end frame stays while text continues.
        assert(route.some(point => Math.abs(point.scroll - 600) < 1 && point.time === 2), 'missing video hold boundary');
        assert(Math.abs(limitScrollStep(route, 0, 1000, 1, 1) - 300) < 1, 'speed limit ignored video portion');
        const firstReady = Math.max(600, (windows[0].scrollHeight - height) / speed);
        const capped = limitScrollStep(route, 600, firstReady, 1, 1);
        assert(Math.abs(capped - (limitWait ? Math.min(firstReady, 900) : firstReady)) < 1, 'waiting-content limit preference ignored');
        assert(Math.abs(limitScrollStep(route, firstReady, 600, 1, 1) - (limitWait ? Math.max(600, firstReady - 300) : 600)) < 1, 'reverse waiting-content cap differs');
        scroll(Math.floor(capped)); layout!.syncContent(timeAtDistance(config, layout!.distance()));
        assert(timeAtDistance(config, layout!.distance()) === 2, 'content cap invented video playback time');
        const endpoint = route.at(-1)!;
        assert(endpoint.time === 8 && endpoint.resetOnEnter === true, 'final queue boundary is not after both paths');
        for (const after of [0, height / 2, height, height / 2, 0]) {
          scroll(endpoint.scroll + after); layout!.syncContent(timeAtDistance(config, layout!.distance()));
          assert(windows[2].getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1, 'last content overlaps footer');
        }
      }
      check();
      story.style.width = '420px'; if (nested) story.style.height = '500px';
      sections.forEach((section, i) => { section.style.height = `${[4200, 1400, 2800][i]}px`; });
      check();
      layout.dispose();
      assert(windows.every(node => !node.hasAttribute('data-scene-anchor-state') && node.style.position === ''), 'cleanup retained independent presentation');
      assert(sections[0].querySelector('input')!.value === 'keep-0', 'cleanup lost React content state');
      results.push({ name });
    } catch (error) { results.push({ name, error: String(error) }); }
    finally { layout?.dispose(); }
  }
  return results;
}
