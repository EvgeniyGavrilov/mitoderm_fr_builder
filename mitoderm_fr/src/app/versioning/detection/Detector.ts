/** Контракт не зависит от хранения координат и способа поиска. */
export type DetectionTarget = { id: string; roots: () => readonly HTMLElement[] };
export type DetectionQuery = { x: number; y: number; node?: Node | null };
export interface Detector {
  register(target: DetectionTarget): () => void;
  find(query: DetectionQuery): DetectionTarget | null;
  refresh(): void;
  dispose(): void;
}
