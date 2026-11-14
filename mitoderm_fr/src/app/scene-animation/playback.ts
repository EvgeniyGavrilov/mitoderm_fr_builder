import type { Values } from './model';
import type { ScrollViewport } from './scrollAnchors';
import type { MotionPath } from './motion';

/** Optional single-owner playback strategy; Three.js material/pose handling stays shared. */
export interface ScenePlayback {
  evaluate(now: number, reduced: boolean): { values: Record<string, Values>; pin?: { targetIds: string[]; viewport: ScrollViewport }; guide?: { targetId: string; path: MotionPath } };
  emit(name: string, now: number): void;
  setProgress(name: string, progress: number): void;
  reset(): void;
  isRunning(now: number): boolean;
  /** Omit for legacy players that need every page scroll notification. */
  usesScroll?(): boolean;
}
