import { createSectionFrame } from '../src/app/scene-animation/video/sectionFrame';

// Runs in Chromium, not jsdom: browser calculates flow, sticky, scrolling and resizing.
const results: { name: string; error?: string }[] = [];
function assert(condition: boolean, message: string) { if (!condition) throw new Error(message); }
for (const nested of [false, true]) for (const distance of [2400, 300, 800]) {
  const name = `${nested ? 'container' : 'page'} scroll, distance=${distance}`;
  let frames: ReturnType<typeof createSectionFrame>[] = [];
  try {
    document.body.innerHTML = '<main id="story"></main>';
    const story = document.getElementById('story')!;
    if (nested) Object.assign(story.style, { height: '800px', overflowY: 'auto' });
    for (let i = 0; i < 3; i++) {
      const track = document.createElement('mito-scroll-zone'), content = document.createElement('mito-content-zone'), section = document.createElement('section');
      track.dataset.componentScrollZone = ''; content.dataset.componentContentZone = '';
      track.style.display = content.style.display = 'contents';
      section.id = `section-${i}`; section.style.height = '1400px'; section.innerHTML = `<input value="keep-${i}">`;
      content.append(section); track.append(content); story.append(track);
      frames.push(createSectionFrame(section, () => {}));
    }
    // Ordinary content after the video makes every sampled anchor reachable.
    const after = document.createElement('footer'); after.style.height = '2000px'; story.append(after);
    const scroll = (y: number) => nested ? story.scrollTo(0, y) : window.scrollTo(0, y);
    function check(height: number) {
      if (nested) story.style.height = `${height}px`;
      frames.forEach((frame, i) => frame.resize(i === 2 ? 0 : distance, height, i === 0 ? 10 : 0));
      scroll(0);
      const start = frames[0].track.getBoundingClientRect().top;
      assert(Math.abs(frames[1].track.getBoundingClientRect().top - start - distance) < 1, 'anchor spacing changed');
      // Advance and reverse, including transition frames on both sides of the anchor.
      for (const y of [0, distance / 2, distance - 1, distance, distance + 1, 2 * distance, distance, distance / 2, 0]) {
        scroll(y);
        assert(Math.abs((nested ? story.scrollTop : window.scrollY) - y) < 1, `scroll sample ${y} was not reached`);
        frames.forEach((frame, i) => frame.progress((y - i * distance) / distance));
        for (let i = 0; i < 2; i++) {
          const current = frames[i].viewport.getBoundingClientRect(), next = frames[i + 1].viewport.getBoundingClientRect();
          assert(current.bottom <= next.top + .5, `content overlaps at scroll=${y}, height=${height}: ${current.bottom} > ${next.top}`);

        }
      }
      for (let i = 0; i < 2; i++) assert(frames[i].track.getBoundingClientRect().bottom <= frames[i + 1].track.getBoundingClientRect().top + .5, 'scroll zones overlap');
    }
    check(800); check(500);
    frames.forEach(frame => frame.dispose());
    assert(document.querySelectorAll('[data-component-scroll-zone]').length === 3, 'cleanup removed React zones');
    assert(!document.querySelector('[data-scene-video-section]'), 'cleanup retained active layout');
    assert((document.querySelector('input') as HTMLInputElement).value === 'keep-0', 'cleanup lost content state');
    results.push({ name });
  } catch (error) { results.push({ name, error: String(error) }); }
  finally { frames.forEach(frame => frame.dispose()); }
}
document.body.innerHTML = '<pre id="result"></pre>';
document.getElementById('result')!.textContent = JSON.stringify(results);
