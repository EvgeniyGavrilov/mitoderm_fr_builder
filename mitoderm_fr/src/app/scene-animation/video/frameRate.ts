export interface Mp4FrameRate { fps: number; type: 'constant' | 'variable' }
interface Box { start: number; payload: number; end: number; type: string }
const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
const typeAt = (view: DataView, start: number) => String.fromCharCode(...[0, 1, 2, 3].map(offset => view.getUint8(start + 4 + offset)));
function* boxes(view: DataView, start: number, end: number): Generator<Box> {
  let offset = start;
  while (offset + 8 <= end) {
    const small = view.getUint32(offset), type = typeAt(view, offset);
    let size = small, payload = offset + 8;
    if (small === 1) {
      if (offset + 16 > end) return;
      const large = Number(view.getBigUint64(offset + 8));
      if (!Number.isSafeInteger(large)) return;
      size = large; payload = offset + 16;
    } else if (small === 0) size = end - offset;
    if (size < payload - offset || offset + size > end) return;
    const next = offset + size;
    yield { start: offset, payload, end: next, type };
    if (next === offset) return;
    offset = next;
  }
}
function readTrack(view: DataView, start: number, end: number) {
  let handler = '', timescale = 0, samples = 0, ticks = 0;
  const deltas = new Set<number>();
  function visit(from: number, to: number) {
    for (const box of boxes(view, from, to)) {
      if (containers.has(box.type)) visit(box.payload, box.end);
      else if (box.type === 'hdlr' && box.start + 20 <= box.end) handler = typeAt(view, box.start + 12);
      else if (box.type === 'mdhd') {
        const version = view.getUint8(box.start + 8);
        timescale = version === 1 ? view.getUint32(box.start + 28) : view.getUint32(box.start + 20);
      } else if (box.type === 'stts') {
        const count = view.getUint32(box.start + 12);
        for (let index = 0, offset = box.start + 16; index < count && offset + 8 <= box.end; index++, offset += 8) {
          const samplesForEntry = view.getUint32(offset), delta = view.getUint32(offset + 4);
          samples += samplesForEntry; ticks += samplesForEntry * delta; deltas.add(delta);
        }
      }
    }
  }
  visit(start, end);
  if (handler !== 'vide' || !timescale || !samples || !ticks) return;
  const fps = samples * timescale / ticks;
  if (!Number.isFinite(fps) || fps <= 0 || fps > 10000) return;
  return { fps: Math.round(fps * 1000) / 1000, type: deltas.size > 1 ? 'variable' as const : 'constant' as const };
}
export function parseMp4FrameRate(buffer: ArrayBuffer): Mp4FrameRate | undefined {
  try {
    const view = new DataView(buffer);
    for (const box of boxes(view, 0, view.byteLength)) {
      if (box.type !== 'moov') continue;
      for (const child of boxes(view, box.payload, box.end)) {
        if (child.type !== 'trak') continue;
        const result = readTrack(view, child.payload, child.end);
        if (result) return result;
      }
    }
  } catch { return undefined; }
  return undefined;
}
