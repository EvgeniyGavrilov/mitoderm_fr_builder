import { createSectionFrame } from './sectionFrame';
import { contentFlowAtOffset, contentOffset } from './contentFlow';
import { smoothContentOffset } from './smoothing';
import { switchContentTarget, switchContentAtOffset } from './switchContent';
import type { ScrollTimePoint } from './scrollLimit';
import { createVideoBackdrop } from './backdrop';
import { resolvePageTarget } from '../anchors/targets';
import { videoSegments, type SceneVideo } from './model';

/** One owner per DOM section. A bad selector never partially changes page geometry. */
const owners = new WeakMap<HTMLElement, object>();
export function controlVideoLayout(video: SceneVideo, resized: () => void, canvas?: HTMLCanvasElement) {
  const wrapper = video.wrapper ? resolvePageTarget(video.wrapper) : null;
  if (wrapper && !(wrapper instanceof HTMLElement)) throw new Error('Обёртка должна быть HTML-элементом.');
  const sections = video.anchors.map(a => resolvePageTarget(a.selector));
  if (sections.some(s => !(s instanceof HTMLElement))) throw new Error('Якорь видео должен указывать HTML-секцию.');
  const blocks = sections as HTMLElement[];
  if (new Set(blocks).size !== blocks.length) throw new Error('Каждому таймкоду нужна отдельная секция.');
  if (blocks.some((block, i) => blocks.some((other, j) => i !== j && block.contains(other)))) throw new Error('Секции видео не должны быть вложены друг в друга. Выберите отдельные блоки.');
  for (let i = 0; i < blocks.length - 1; i++) {
    if (!(blocks[i].compareDocumentPosition(blocks[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING)) throw new Error('Секции должны идти в порядке таймкодов на странице.');
  }
  let parent = blocks[0].parentElement;
  while (parent && !blocks.every(block => parent!.contains(block))) parent = parent.parentElement;
  if (!parent) throw new Error('Секции должны находиться в одном документе.');
  if (wrapper && blocks.some(b => b === wrapper || !wrapper.contains(b))) throw new Error('Все секции должны находиться внутри выбранной обёртки.');
  if (blocks.some(b => owners.has(b))) throw new Error('Эта секция уже управляется другим видео.');
  for (const b of blocks) {
    const css = getComputedStyle(b);
    if (['absolute', 'fixed', 'sticky'].includes(css.position) || css.display === 'inline') throw new Error('Для якорей нужны обычные блочные секции в потоке страницы.');
    if (canvas && b.contains(canvas)) throw new Error('Выберите секции контента отдельно от компонента с canvas.');
  }
  function nearestScrollport(block: HTMLElement): HTMLElement | null {
    for (let p = block.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(style.overflowY || style.overflow)) return p;
    }
    return null;
  }
  let scrollport = nearestScrollport(blocks[0]);
  if (video.scrollContainer) {
    const selected = resolvePageTarget(video.scrollContainer);
    if (!(selected instanceof HTMLElement)) throw new Error('Контейнер прокрутки должен быть HTML-элементом.');
    if (selected === document.body || selected === document.documentElement) scrollport = null;
    else {
      if (blocks.some(block => block === selected || !selected.contains(block))) throw new Error('Все секции должны находиться внутри выбранного контейнера прокрутки.');
      const style = getComputedStyle(selected);
      const overflow = style.overflowY || style.overflow;
      if (overflow === 'hidden') throw new Error('У выбранной обёртки задан overflow-y: hidden, который запрещает обычную прокрутку. Уберите hidden; для обычной обёртки источник скролла определяется автоматически.');
      // A selector may identify an app/story wrapper, not the actual scrollport.
      // Preserve native page scrolling or use the common scroller of its sections.
      if (/(auto|scroll)/.test(overflow)) scrollport = selected;
    }
  }
  if (blocks.some(block => nearestScrollport(block) !== scrollport)) throw new Error('Секции используют разные контейнеры прокрутки. Выберите их общий источник скролла и уберите независимую прокрутку внутри секций.');
  if (scrollport) {
    const style = getComputedStyle(scrollport);
    if ((style.overflowY || style.overflow) === 'hidden') throw new Error('Общая обёртка секций использует overflow-y: hidden. Уберите hidden, чтобы разрешить обычную прокрутку.');
  }
  const token = {}, segments = videoSegments(video);
  const frames: ReturnType<typeof createSectionFrame>[] = [];
  let backdrop: ReturnType<typeof createVideoBackdrop> | undefined;
  const viewportHeight = () => scrollport?.clientHeight || window.innerHeight;
  try {
    for (const block of blocks) frames.push(createSectionFrame(block, resized));
    frames.forEach((frame, i) => frame.resize(segments[i]?.distance ?? 0, viewportHeight(), video.anchors[i].zIndex ?? 0));
    if (canvas) backdrop = createVideoBackdrop(canvas, frames.map(frame => frame.track), scrollport, video.backdropClass ?? '', video.stickyExit ?? false);
    blocks.forEach(block => owners.set(block, token));
  } catch (error) { backdrop?.dispose(); frames.reverse().forEach(frame => frame.dispose()); throw error; }
  const tracks = frames.map(frame => frame.track);
  let contentTime = video.start;
  let displayedOffset: number | undefined;
  let displayedAnchor: number | undefined;
  const syncContent = (time = contentTime, elapsedMs = 0, responseMs = 0) => {
    contentTime = time;
    const height = viewportHeight();
    const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
    const rects = tracks.map(track => track.getBoundingClientRect());
    const tops = rects.map(rect => rect.top);
    const tailScroll = Math.max(0, viewportTop - tops.at(-1)!);
    const heights = frames.map(frame => frame.viewport.scrollHeight);
    const times = video.anchors.map(anchor => anchor.time);
    const switched = video.contentMode === 'switch' ? switchContentTarget(heights, times, time, height, tailScroll) : undefined;
    const destination = switched?.offset ?? contentOffset(heights, times, time, height, tailScroll);
    // A different anchor is a new content window, never an interpolation from
    // the previous section's local scroll position (also when scrolling back).
    const changedAnchor = switched !== undefined && displayedAnchor !== switched.active;
    displayedOffset = displayedOffset === undefined || changedAnchor ? destination : smoothContentOffset(displayedOffset, destination, elapsedMs, responseMs);
    displayedAnchor = switched?.active;
    const flow = switched ? switchContentAtOffset(heights, switched.active, displayedOffset, height) : contentFlowAtOffset(heights, displayedOffset, height);
    const visibleHeight = Math.max(0, Math.min(height, tops.at(-1)! + parseFloat(tracks.at(-1)!.style.height) - viewportTop));
    // Before the first anchor content enters with the document. After the last,
    // page scroll advances through the final text while video time stays fixed.
    const shift = Math.max(0, tops[0] - viewportTop);
    frames.forEach((frame, i) => {
      // Logical scroll progress, independent of decoder latency and presentation
      // smoothing. The terminal anchor uses its natural page-scroll tail.
      const end = times[i + 1];
      const progress = end === undefined ? tailScroll / Math.max(1, parseFloat(tracks[i].style.height)) : (time - times[i]) / (end - times[i]);
      const before = time < times[i] || (i === 0 && shift > 0);
      frame.publishProgress(progress, before ? 'before' : progress >= 1 ? 'after' : 'active', video.contentMode ?? 'continuous');
      frame.place(flow[i].scroll, flow[i].top + shift, viewportTop, height, visibleHeight, rects[i].left, rects[i].width);
    });
    return displayedOffset !== destination;
  };
  syncContent(contentTime);
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resized) : null;
  observer?.observe(parent); if (scrollport && scrollport !== parent) observer?.observe(scrollport);
  const observed = new Set<HTMLElement>();
  for (const block of blocks) for (let node: HTMLElement | null = block; node && node !== parent; node = node.parentElement) {
    if (!observed.has(node)) { observed.add(node); observer?.observe(node); }
  }
  const distance = () => {
    // Reading current geometry also handles content above the story changing height.
    const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
    const tops = tracks.map(block => block.getBoundingClientRect().top);
    if (viewportTop <= tops[0]) return 0;
    for (let i = 0; i < segments.length; i++) {
      if (viewportTop < tops[i + 1]) {
        const fraction = Math.max(0, Math.min(1, (viewportTop - tops[i]) / (tops[i + 1] - tops[i])));
        return segments[i].offset + fraction * segments[i].distance;
      }
    }
    const last = segments.at(-1)!;
    return last.offset + last.distance;
  };
  const scrollDriver = {
    root: scrollport,
    read: () => scrollport?.scrollTop ?? window.scrollY,
    write(position: number) {
      if (scrollport) scrollport.scrollTo({ top: position, left: scrollport.scrollLeft, behavior: 'instant' });
      else window.scrollTo({ top: position, left: window.scrollX, behavior: 'instant' });
    },
    max: () => scrollport ? Math.max(0, scrollport.scrollHeight - scrollport.clientHeight) : Math.max(0, (document.scrollingElement ?? document.documentElement).scrollHeight - window.innerHeight),
    height: () => scrollport?.clientHeight || window.innerHeight,
    route(): ScrollTimePoint[] {
      const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
      const position = scrollport?.scrollTop ?? window.scrollY;
      const tops = tracks.map(block => position + block.getBoundingClientRect().top - viewportTop);
      return video.anchors.flatMap((anchor, i) => {
        const point = { scroll: tops[i], time: anchor.time, maxRate: anchor.maxScrollVideoRate, accumulate: anchor.accumulateScroll, resetOnEnter: i === video.anchors.length - 1 ? true : anchor.resetScrollOnEnter };
        // The end of a legacy hold is a timing point, not a second anchor entry.
        return anchor.hold && segments[i] ? [point, { scroll: tops[i] + (tops[i + 1] - tops[i]) * anchor.hold / segments[i].distance, time: anchor.time, maxRate: anchor.maxScrollVideoRate, accumulate: anchor.accumulateScroll }] : [point];
      });
    },
  };
  return { distance, scrollport, blocks, tracks, scrollDriver, syncContent, get valid() { return frames.every(frame => frame.valid); }, updateBackdrop: (preview = false) => backdrop?.update(preview),
    refresh() {
      frames.forEach((frame, i) => frame.resize(segments[i]?.distance ?? 0, viewportHeight(), video.anchors[i].zIndex ?? 0));
      syncContent(contentTime);
      // Heights are controlled, but component wrappers may add padding or gaps.
      // Map the measured interval to the planned interval so every anchor stays exact.
      const tops = tracks.map(b => b.getBoundingClientRect().top);
      for (let i = 0; i < segments.length; i++) if (tops[i + 1] <= tops[i]) throw new Error('Точки секций должны идти сверху вниз. Проверьте порядок и расположение блоков.');
      const adjusted = segments.some((segment, i) => Math.abs(tops[i + 1] - tops[i] - segment.distance) > 2);
      return adjusted ? 'Учтены отступы и обёртки между секциями: таймкоды привязаны к фактическим позициям блоков.' : '';
    },
    dispose() { observer?.disconnect(); backdrop?.dispose(); for (const b of blocks) if (owners.get(b) === token) owners.delete(b); frames.forEach(frame => frame.dispose()); },
  };
}
