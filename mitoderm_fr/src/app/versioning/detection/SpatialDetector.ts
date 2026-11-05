import type { Detector, DetectionQuery, DetectionTarget } from "./Detector";
import { IntervalIndex } from "./IntervalIndex";
type Entry = { target: DetectionTarget; root: HTMLElement; left: number; right: number; top: number; bottom: number };

/** Экспериментальная стратегия. Не подключена к действующему редактору. */
export class SpatialDetector implements Detector {
  private targets = new Set<DetectionTarget>();
  private entries: Entry[] = [];
  private index = new IntervalIndex<IntervalIndex<Entry>>([]);
  private dirty = false;
  private frame: number | null = null;

  register(target: DetectionTarget) {
    if (this.targets.has(target)) throw new Error("Target already registered");
    this.targets.add(target);
    this.entries.push(...this.measure(target));
    this.dirty = true;
    if (this.frame === null) this.frame = requestAnimationFrame(this.track);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.targets.delete(target);
      this.entries = this.entries.filter(entry => entry.target !== target);
      this.dirty = true;
      if (!this.targets.size) this.stop();
    };
  }

  // Один цикл для всех целей отслеживает scroll, resize, CSS/Motion и замену DOM через HMR.
  // ResizeObserver один не отслеживает перемещение без изменения размеров.
  private track = () => {
    this.refresh();
    this.frame = this.targets.size ? requestAnimationFrame(this.track) : null;
  };

  private measure(target: DetectionTarget): Entry[] {
    const entries: Entry[] = [];
    for (const root of target.roots()) {
      if (!root.isConnected || root.hidden || getComputedStyle(root).display === "none") continue;
      const { left, right, top, bottom, width, height } = root.getBoundingClientRect();
      if (![left,right,top,bottom].every(Number.isFinite) || width <= 0 || height <= 0) continue;
      entries.push({ target, root, left, right, top, bottom });
    }
    return entries;
  }

  refresh() {
    const next = [...this.targets].flatMap(target => this.measure(target));
    const unchanged = next.length === this.entries.length && next.every((entry,i) => {
      const old = this.entries[i];
      return entry.target === old.target && entry.root === old.root && entry.left === old.left
        && entry.right === old.right && entry.top === old.top && entry.bottom === old.bottom;
    });
    if (!unchanged) { this.entries = next; this.dirty = true; }
  }

  private rebuild() {
    // Map группирует равные X-диапазоны; поиск внутри диапазона выполняют деревья.
    const groups = new Map<string, Entry[]>();
    for (const entry of this.entries) {
      const key = `${entry.left}:${entry.right}`;
      const group = groups.get(key) ?? [];
      group.push(entry); groups.set(key,group);
    }
    this.index = new IntervalIndex([...groups.values()].map(group => ({
      start: group[0].left, end: group[0].right,
      value: new IntervalIndex(group.map(entry => ({ start: entry.top, end: entry.bottom, value: entry }))),
    })));
    this.dirty = false;
  }

  find({ x, y, node }: DetectionQuery): DetectionTarget | null {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (this.dirty) this.rebuild();
    const candidates = this.index.at(x).flatMap(ys => ys.at(y));
    if (!candidates.length) return null;
    // Реальный event.target учитывает перекрытия и pointer-events. Для запроса только
    // с координатами браузер определяет верхний доступный элемент через hit testing.
    const hit = node === undefined ? document.elementFromPoint(x,y) : node;
    if (!hit || (hit instanceof Element && hit.closest(".version-tools-row, [data-editor-tools], [data-component-builder]"))) return null;
    const byRoot = new Map<Node,DetectionTarget>();
    for (const candidate of candidates) byRoot.set(candidate.root,candidate.target);
    // Идём вверх от элемента, а не перебираем всех его потомков: ближайший корень побеждает.
    for (let current: Node | null = hit; current; current = current.parentNode) {
      const target = byRoot.get(current);
      if (target) return target;
    }
    return null;
  }

  private stop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }
  dispose() {
    this.stop(); this.targets.clear(); this.entries = [];
    this.index = new IntervalIndex([]); this.dirty = false;
  }
}
