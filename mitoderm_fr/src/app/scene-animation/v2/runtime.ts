import { clamp, type Values, type AnimationClip } from '../model';
import type { MotionPath } from '../motion';
import type { ScenePlayback } from '../playback';
import { scrollViewport, type ScrollViewport } from '../scrollAnchors';
import { rebaseClip, sampleTrack, stepStart, timePosition, type TimelineProject, type Waypoint, type Track } from './model';
import { resolvePageTarget } from '../anchors/targets';
import { scrollAnchorGeometry } from '../anchors/scrollGeometry';
import { createSlidePlayback } from '../slidePlayback';

export interface RouteReading { index: number; progress: number; inside: boolean; viewport: ScrollViewport; slide?: Element }
export function readRoute(anchors: Waypoint[]): { reading?: RouteReading; error?: string } {
  if (anchors.length < 2) return { error: 'Добавьте минимум два якоря.' };
  try {
    const targets = anchors.map(anchor => {
      try { return resolvePageTarget(anchor.selector); }
      catch (error) { throw new Error(`Якорь «${anchor.name}»: ${error instanceof Error ? error.message : 'Не найден элемент'}`); }
    });
    const elements = targets.map(target => scrollAnchorGeometry(target));
    const viewport = scrollViewport(elements[0].element, elements.at(-1)!.element);
    if (viewport.height <= 0 || viewport.width <= 0) return { error: 'Область прокрутки пока не имеет размера.' };
    const positions = elements.map(({ rect }, i) => {
      return rect.top + (anchors[i].edge === 'end' ? rect.height : 0) - viewport.top - viewport.height * anchors[i].viewport;
    });
    for (let i = 0; i < positions.length; i++) {
      if (!Number.isFinite(positions[i])) return { error: `Не удалось измерить якорь ${i + 1} «${anchors[i].name}».` };
      if (i > 0 && positions[i] - positions[i - 1] <= .5) {
        const describe = (index: number) => `${index + 1} «${anchors[index].name}» (${anchors[index].edge === 'end' ? 'конец' : 'начало'} блока, ${Math.round(anchors[index].viewport * 100)}% окна)`;
        const gap = Math.round(positions[i] - positions[i - 1]);
        return { error: `Скролл-анимация остановлена: точки должны идти сверху вниз. Между якорями ${describe(i - 1)} → ${describe(i)} интервал ${gap} px вместо положительного. Измените порядок, границу блока или точку окна у этих якорей.` };
      }
    }
    const next = positions.findIndex(position => position > 0);
    const index = next < 0 ? anchors.length - 2 : Math.max(0, next - 1);
    const progress = clamp(-positions[index] / (positions[index + 1] - positions[index]));
    const slideIndex = progress >= 1 ? Math.min(index + 1, anchors.length - 1) : index;
    return { reading: { index, progress, inside: positions[0] <= 0 && positions.at(-1)! >= 0, viewport, ...(anchors[slideIndex].autoplay ? { slide: targets[slideIndex] } : {}) } };
  } catch (error) { return { error: error instanceof Error ? error.message : 'Не удалось измерить якоря.' }; }
}
export class TimelinePlayer implements ScenePlayback {
  private starts = new Map<string, number>();
  private progress = new Map<string, number>();
  private entered = new Set<string>();
  private slidePlayback = createSlidePlayback();
  private guideCache?: { clip: AnimationClip; base: string; path: MotionPath };
  preview: { targetId: string; index: number; progress: number; track?: Track } | null = null;
  constructor(public project: TimelineProject) {}
  reset() { this.starts.clear(); this.progress.clear(); this.entered.clear(); this.preview = null; this.slidePlayback.reset(); this.guideCache = undefined; }
  emit(name: string, now: number) {
    this.preview = null;
    this.project.tracks.forEach(track => { if (track.enabled && track.driver === 'event' && track.source === name) this.starts.set(track.targetId, now); });
  }
  setProgress(name: string, progress: number) { if (Number.isFinite(progress)) this.progress.set(name, clamp(progress)); }
  private duration(track: Track) { return this.project.anchors.slice(0, -1).reduce((sum, anchor) => sum + (track.steps[anchor.id]?.duration ?? 1000), 0); }
  isRunning(now: number) { return this.project.tracks.some(track => track.enabled && this.starts.has(track.targetId) && now < this.starts.get(track.targetId)! + this.duration(track)); }
  usesScroll() { return this.project.anchors.length >= 2 && (this.project.anchors.some(anchor => anchor.autoplay) || this.project.tracks.some(track => track.enabled && (track.driver === 'scroll' || track.driver === 'enter') && Object.keys(track.steps).length > 0)); }
  evaluate(now: number, reduced: boolean) {
    const values: Record<string, Values> = structuredClone(this.project.objects);
    const reading = this.usesScroll() ? readRoute(this.project.anchors).reading : undefined;
    this.slidePlayback.sync(!this.preview && reading?.inside ? reading.slide : undefined);
    const pinned: string[] = [];
    let guide: { targetId: string; path: MotionPath } | undefined;
    for (const track of this.project.tracks) {
      if (!track.enabled || this.project.anchors.length < 2) continue;
      let position: { index: number; progress: number } | undefined;
      if (track.driver === 'scroll') position = reading;
      else if (track.driver === 'progress') {
        const p = this.progress.get(track.source);
        if (p !== undefined) position = timePosition(track, this.project.anchors, p);
      } else {
        if (track.driver === 'enter') {
          if (reading?.inside && !this.entered.has(track.targetId)) this.starts.set(track.targetId, now);
          if (reading?.inside) this.entered.add(track.targetId); else this.entered.delete(track.targetId);
        }
        const start = this.starts.get(track.targetId);
        if (start !== undefined) position = timePosition(track, this.project.anchors, reduced ? 1 : (now - start) / this.duration(track));
      }
      if (position) values[track.targetId] = sampleTrack(track, this.project.anchors, position.index, position.progress, values[track.targetId]);
      if (track.driver === 'scroll' && track.pin && reading?.inside && Object.keys(track.steps).length) pinned.push(track.targetId);
    }
    if (this.preview) {
      const preview = this.preview, track = preview.track ?? this.project.tracks.find(track => track.targetId === preview.targetId);
      if (track) values[preview.targetId] = sampleTrack(track, this.project.anchors, preview.index, preview.progress, this.project.objects[preview.targetId]);
      const clip = track?.steps[this.project.anchors[preview.index]?.id];
      if (track && clip?.path) {
        const base = stepStart(track, this.project.anchors, preview.index, this.project.objects[preview.targetId]), signature = JSON.stringify(base);
        if (this.guideCache?.clip !== clip || this.guideCache.base !== signature) this.guideCache = { clip, base: signature, path: rebaseClip(clip, base).path! };
        guide = { targetId: preview.targetId, path: this.guideCache.path };
      }
    }
    return { values, pin: !this.preview && pinned.length && reading ? { targetIds: pinned, viewport: reading.viewport } : undefined, guide };
  }
}
