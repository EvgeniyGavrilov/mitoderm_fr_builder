export interface Suggestion { id: string; label: string; url?: string }
export interface Caret { anchor: number; focus: number }
export interface Snapshot { value: string; caret: Caret }
export type Part = { kind: 'text'; text: string; start: number; end: number }
  | { kind: 'key'; id: string; label: string; start: number; end: number };

export const normalize = (value: string) => value.replace(/\r\n?/g, '\n');
export function suggestionMap(suggestions: readonly Suggestion[]): Map<string, string> {
  const result = new Map<string, string>();
  for (const { id, label } of suggestions) {
    if (!id || /[\[\]\r\n]/.test(id)) throw new Error(`Invalid suggestion id: ${JSON.stringify(id)}`);
    if (result.has(id)) throw new Error(`Duplicate suggestion id: ${id}`);
    result.set(id, label);
  }
  return result;
}

export function parts(value: string, suggestions: Map<string, string>): Part[] {
  const result: Part[] = [];
  let offset = 0;
  for (const match of value.matchAll(/\[([^\[\]\r\n]+)\]/g)) {
    if (!suggestions.has(match[1])) continue;
    const start = match.index!;
    if (start > offset) result.push({ kind: 'text', text: value.slice(offset, start), start: offset, end: start });
    offset = start + match[0].length;
    result.push({ kind: 'key', id: match[1], label: suggestions.get(match[1])!, start, end: offset });
  }
  if (offset < value.length) result.push({ kind: 'text', text: value.slice(offset), start: offset, end: value.length });
  return result;
}

/** Expand partial selections to whole chips; never split a [key]. */
export function selectionBounds(value: string, caret: Caret, map: Map<string, string>): [number, number] {
  let from = Math.max(0, Math.min(caret.anchor, caret.focus, value.length));
  let to = Math.max(from, Math.min(Math.max(caret.anchor, caret.focus), value.length));
  for (const part of parts(value, map)) {
    if (part.kind !== 'key') continue;
    if (from > part.start && from < part.end) from = part.start;
    if (to > part.start && to < part.end) to = part.end;
  }
  return [from, to];
}

export function replaceSelection(value: string, caret: Caret, text: string, map: Map<string, string>): Snapshot {
  const [from, to] = selectionBounds(value, caret, map);
  const inserted = normalize(text);
  const position = from + inserted.length;
  return { value: value.slice(0, from) + inserted + value.slice(to), caret: { anchor: position, focus: position } };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function deleteSelection(value: string, caret: Caret, backward: boolean, map: Map<string, string>): Snapshot {
  let [from, to] = selectionBounds(value, caret, map);
  if (from === to) {
    const key = parts(value, map).find(part => part.kind === 'key' && (backward ? part.end === from : part.start === to));
    if (key) { from = key.start; to = key.end; }
    else if (backward && from > 0) {
      let previous = 0;
      for (const segment of graphemes.segment(value.slice(0, from))) previous = segment.index;
      from = previous;
    } else if (!backward && to < value.length) {
      const first = graphemes.segment(value.slice(to))[Symbol.iterator]().next().value;
      to += first?.segment.length ?? 0;
    }
  }
  return replaceSelection(value, { anchor: from, focus: to }, '', map);
}
