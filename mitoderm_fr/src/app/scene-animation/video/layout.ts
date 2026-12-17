import { createSectionFrame } from './sectionFrame';
import { contentFlowAtOffset, contentOffset } from './contentFlow';
import { smoothContentOffset } from './smoothing';
import { switchContentTarget, switchContentAtOffset } from './switchContent';
import { planIndependentSection, sampleIndependentSection, type IndependentSection } from './independentScroll';
import type { ScrollTimePoint } from './scrollLimit';
import { createVideoBackdrop } from './backdrop';
import { resolvePageTarget } from '../anchors/targets';
import { playableVideo, videoSegments, type SceneVideo } from './model';
import { createSceneWidthResizeObserver } from '../observerPolicy';

/** One owner per DOM section. A bad selector never partially changes page geometry. */
const owners = new WeakMap<HTMLElement, object>();
export function controlVideoLayout(video: SceneVideo, resized: () => void, canvas?: HTMLCanvasElement, nativeVideo?: HTMLVideoElement, fixedViewportHeight?: number) {
  video = playableVideo(video);
  if (!video.anchors.length) throw new Error('Все якоря находятся за концом видео. Переместите точку в доступный диапазон или выберите более длинное видео.');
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
  const finalSegment = segments.length === blocks.length ? segments.at(-1) : undefined;
  const frames: ReturnType<typeof createSectionFrame>[] = [];
  let backdrop: ReturnType<typeof createVideoBackdrop> | undefined;
  const viewportHeight = () => scrollport?.clientHeight || fixedViewportHeight || window.innerHeight;
  const contentSpeed = video.contentScrollSpeed ?? 1;
  let independentPlans: IndependentSection[] | undefined;
  const resizeFrames = () => {
    // Size the windows before measuring text: responsive wrapping changes its range.
    frames.forEach((frame, i) => frame.resize((segments[i]?.distance ?? 0) + (finalSegment && i === frames.length - 1 ? viewportHeight() : 0), viewportHeight(), video.anchors[i].zIndex ?? 0));
    if (video.independentContentScroll) {
      independentPlans = frames.map((frame, i) => planIndependentSection(segments[i]?.distance ?? 0, frame.viewport.scrollHeight, viewportHeight(), contentSpeed,
        video.contentMode !== 'switch' || i === frames.length - 1 ? viewportHeight() : 0));
      frames.forEach((frame, i) => { frame.track.style.height = `${independentPlans![i].distance}px`; });
    }
  };
  try {
    for (const block of blocks) frames.push(createSectionFrame(block, resized));
    resizeFrames();
    if (canvas) backdrop = createVideoBackdrop(canvas, frames.map(frame => frame.track), scrollport, video.backdropClass ?? '', video.stickyExit ?? false, video.backdropExtendToTop ?? false, nativeVideo, fixedViewportHeight);
    blocks.forEach(block => owners.set(block, token));
  } catch (error) { backdrop?.dispose(); frames.reverse().forEach(frame => frame.dispose()); throw error; }
  const tracks = frames.map(frame => frame.track);
  // End-of-video is a timing boundary, not another content component. Reserve
  // one viewport after it for the final window to leave naturally before footer.
  const timingTops = () => {
    const tops = tracks.map(track => track.getBoundingClientRect().top);
    if (finalSegment) tops.push(tops.at(-1)! + (independentPlans?.at(-1)?.readyDistance ?? finalSegment.distance));
    return tops;
  };
  let contentTime = video.start;
  let displayedOffset: number | undefined;
  let displayedAnchor: number | undefined;
  let contentPreview = false;
  let autoplaySlide: HTMLElement | undefined;
  const syncContent = (time = contentTime, elapsedMs = 0, responseMs = 0, preview = false) => {
    contentTime = time;
    contentPreview = preview;
    const height = viewportHeight();
    const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
    const rects = tracks.map(track => track.getBoundingClientRect());
    const tops = rects.map(rect => rect.top);
    const tailScroll = preview ? 0 : Math.max(0, viewportTop - tops.at(-1)! - (finalSegment?.distance ?? 0));
    const heights = frames.map(frame => frame.viewport.scrollHeight);
    const times = video.anchors.map(anchor => anchor.time);
    const endTime = finalSegment ? video.end : undefined;
    const locals = independentPlans?.map((plan, i) => {
      if (!preview) return viewportTop - tops[i];
      const end = times[i + 1] ?? video.end;
      return end > times[i] ? (time - times[i]) / (end - times[i]) * plan.readyDistance : time < times[i] ? -1 : 0;
    });
    const samples = independentPlans?.map((plan, i) => sampleIndependentSection(plan, locals![i], contentSpeed));
    let active = 0;
    while (active + 1 < frames.length && (samples ? (preview ? time >= times[active + 1] : viewportTop >= tops[active + 1]) : time >= times[active + 1])) active++;
    const switched = video.contentMode === 'switch'
      ? samples ? { active, offset: samples[active].contentOffset } : switchContentTarget(heights, times, time, height, tailScroll, endTime)
      : undefined;
    const destination = switched?.offset ?? (samples
      ? heights.slice(0, active).reduce((sum, h) => sum + Math.max(height, h), 0) + samples[active].contentOffset
      : contentOffset(heights, times, time, height, tailScroll, endTime));
    // A different anchor is a new content window, never an interpolation from
    // the previous section's local scroll position (also when scrolling back).
    const changedAnchor = switched !== undefined && displayedAnchor !== switched.active;
    displayedOffset = displayedOffset === undefined || changedAnchor ? destination : smoothContentOffset(displayedOffset, destination, elapsedMs, responseMs);
    displayedAnchor = switched?.active;
    const flow = switched ? switchContentAtOffset(heights, switched.active, displayedOffset, height) : contentFlowAtOffset(heights, displayedOffset, height);
    const visibleHeight = preview ? height : Math.max(0, Math.min(height, tops.at(-1)! + parseFloat(tracks.at(-1)!.style.height) - viewportTop));
    // Before the first anchor content enters with the document. After the video
    // end, page scroll moves the final window out while video time stays fixed.
    const shift = preview ? 0 : Math.max(0, tops[0] - viewportTop);
    autoplaySlide = !preview && shift <= 0 && visibleHeight > 0 && video.anchors[active]?.autoplay ? blocks[active] : undefined;
    frames.forEach((frame, i) => {
      // Logical scroll progress, independent of decoder latency and presentation
      // smoothing. Legacy anchors exactly at video end use a natural scroll tail.
      const end = times[i + 1] ?? endTime;
      const progress = samples ? samples[i].progress : end === undefined ? tailScroll / Math.max(1, parseFloat(tracks[i].style.height)) : (time - times[i]) / (end - times[i]);
      const before = locals ? locals[i] < 0 : time < times[i] || (i === 0 && shift > 0);
      frame.publishProgress(progress, before ? 'before' : progress >= 1 ? 'after' : 'active', video.contentMode ?? 'continuous');
      frame.place(flow[i].scroll, flow[i].top + shift, viewportTop, height, visibleHeight, rects[i].left, rects[i].width);
    });
    return displayedOffset !== destination;
  };
  syncContent(contentTime);
  const observer = createSceneWidthResizeObserver(resized);
  observer?.observe(parent); if (scrollport && scrollport !== parent) observer?.observe(scrollport);
  const observed = new Set<HTMLElement>();
  for (const block of blocks) for (let node: HTMLElement | null = block; node && node !== parent; node = node.parentElement) {
    if (!observed.has(node)) { observed.add(node); observer?.observe(node); }
  }
  const distance = () => {
    // Reading current geometry also handles content above the story changing height.
    const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
    const tops = timingTops();
    if (viewportTop <= tops[0]) return 0;
    for (let i = 0; i < segments.length; i++) {
      if (viewportTop < tops[i + 1]) {
        if (independentPlans) return segments[i].offset + Math.min(segments[i].distance, Math.max(0, viewportTop - tops[i]));
        const fraction = Math.max(0, Math.min(1, (viewportTop - tops[i]) / (tops[i + 1] - tops[i])));
        return segments[i].offset + fraction * segments[i].distance;
      }
    }
    const last = segments.at(-1);
    return last ? last.offset + last.distance : 0;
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
      const tops = timingTops().map(top => position + top - viewportTop);
      if (independentPlans) {
        const points: ScrollTimePoint[] = [];
        video.anchors.forEach((anchor, i) => {
          const segment = segments[i];
          const policy = { maxRate: anchor.maxScrollVideoRate, accumulate: anchor.accumulateScroll };
          const start = tops[i], finish = i + 1 < frames.length ? tops[i + 1] : start + independentPlans![i].readyDistance;
          const ready = start + independentPlans![i].readyDistance;
          const waitCap = video.limitContentWhileVideoWaits && ready > start + (segment?.distance ?? 0)
            ? { holdPixelsPerSecond: video.pixelsPerSecond } : {};
          points.push({ scroll: start, time: anchor.time, ...policy, ...(!segment ? waitCap : {}), resetOnEnter: anchor.resetScrollOnEnter });
          if (segment) {
            if (anchor.hold > 0) points.push({ scroll: start + anchor.hold, time: anchor.time, ...policy });
            if (start + segment.distance < finish) points.push({ scroll: start + segment.distance, time: segment.end.time, ...policy, ...waitCap });
          }
          // A continuous window's exit is presentation, not more text to read.
          // Finish the optional cap before that exit, retaining anchor policies.
          if (waitCap.holdPixelsPerSecond && ready < finish) points.push({ scroll: ready, time: segment?.end.time ?? anchor.time, ...policy });
          if (i === frames.length - 1) {
            if (finish > points.at(-1)!.scroll) points.push({ scroll: finish, time: video.end, resetOnEnter: true });
            else points.at(-1)!.resetOnEnter = true;
          }
        });
        return points;
      }
      const points: ScrollTimePoint[] = video.anchors.flatMap((anchor, i) => {
        const point = { scroll: tops[i], time: anchor.time, maxRate: anchor.maxScrollVideoRate, accumulate: anchor.accumulateScroll, resetOnEnter: !finalSegment && i === video.anchors.length - 1 ? true : anchor.resetScrollOnEnter };
        // The end of a legacy hold is a timing point, not a second anchor entry.
        return anchor.hold && segments[i] ? [point, { scroll: tops[i] + (tops[i + 1] - tops[i]) * anchor.hold / segments[i].distance, time: anchor.time, maxRate: anchor.maxScrollVideoRate, accumulate: anchor.accumulateScroll }] : [point];
      });
      if (finalSegment) points.push({ scroll: tops.at(-1)!, time: video.end, resetOnEnter: true });
      return points;
    },
  };
  return { distance, scrollport, blocks, tracks, scrollDriver, syncContent,
    autoplaySlide: () => autoplaySlide,
    anchorPosition(id: string) {
      const index = video.anchors.findIndex(anchor => anchor.id === id);
      if (index < 0 || !frames[index].valid) return null;
      const viewportTop = scrollport ? scrollport.getBoundingClientRect().top + scrollport.clientTop : 0;
      return Math.max(0, Math.min(scrollDriver.max(), scrollDriver.read() + tracks[index].getBoundingClientRect().top - viewportTop));
    },
    get valid() { return frames.every(frame => frame.valid); }, updateBackdrop: (preview = false) => backdrop?.update(preview),
    refresh() {
      resizeFrames();
      syncContent(contentTime, 0, 0, contentPreview);
      // Heights are controlled, but component wrappers may add padding or gaps.
      // Map the measured interval to the planned interval so every anchor stays exact.
      const tops = timingTops();
      for (let i = 0; i < segments.length; i++) if (tops[i + 1] <= tops[i]) throw new Error('Точки секций должны идти сверху вниз. Проверьте порядок и расположение блоков.');
      const adjusted = segments.some((segment, i) => Math.abs(tops[i + 1] - tops[i] - (independentPlans ? i === frames.length - 1 ? independentPlans[i].readyDistance : independentPlans[i].distance : segment.distance)) > 2);
      return adjusted ? 'Учтены отступы и обёртки между секциями: таймкоды привязаны к фактическим позициям блоков.' : '';
    },
    dispose() { observer?.disconnect(); backdrop?.dispose(); for (const b of blocks) if (owners.get(b) === token) owners.delete(b); frames.forEach(frame => frame.dispose()); },
  };
}
