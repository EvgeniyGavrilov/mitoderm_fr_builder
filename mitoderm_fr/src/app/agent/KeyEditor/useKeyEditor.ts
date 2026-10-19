import { useEffect, useLayoutEffect, useRef } from 'react';
import { deleteSelection, normalize, replaceSelection, selectionBounds, type Caret, type Snapshot } from './model';
import { readCaret, readContent, renderContent, restoreCaret } from './dom';

interface Options {
  invalidKeys?: ReadonlySet<string>;
  value: string;
  map: Map<string, string>;
  disabled: boolean;
  maxLength?: number;
  onChange: (value: string) => void;
}
interface Pending { kind: string; caret: Caret }

/** DOM/Selection adapter for the original contenteditable approach. No editor library. */
export function useKeyEditor(options: Options) {
  const rootRef = useRef<HTMLDivElement>(null);
  const latest = useRef(options);
  latest.current = options;
  const initial = normalize(options.value);
  const current = useRef<Snapshot>({ value: initial, caret: { anchor: initial.length, focus: initial.length } });
  const history = useRef<Snapshot[]>([current.current]);
  const historyIndex = useRef(0);
  const pending = useRef<Pending | null>(null);
  const group = useRef<{ kind: string; time: number; caret: Caret } | null>(null);
  const composing = useRef(false);
  const initialized = useRef(false);
  const mapRef = useRef<Map<string, string> | null>(null);

  function selection(): Caret {
    return rootRef.current ? readCaret(rootRef.current) ?? current.current.caret : current.current.caret;
  }
  function saveSelection(): void {
    const caret = rootRef.current && readCaret(rootRef.current);
    if (caret) current.current = { ...current.current, caret };
  }
  function capture(kind: string): void {
    if (!composing.current) pending.current = { kind, caret: selection() };
  }
  function paint(snapshot: Snapshot, focus: boolean): void {
    const root = rootRef.current;
    if (!root) return;
    renderContent(root, snapshot.value, latest.current.map, latest.current.invalidKeys);
    if (focus) {
      root.focus({ preventScroll: true });
      restoreCaret(root, snapshot.caret);
      const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
      const rect = range?.getBoundingClientRect?.();
      const bounds = root.getBoundingClientRect();
      if (rect && rect.height && (rect.bottom > bounds.bottom || rect.top < bounds.top)) {
        root.scrollTop += rect.bottom > bounds.bottom ? rect.bottom - bounds.bottom + 12 : rect.top - bounds.top - 12;
      }
    }
  }
  function commit(snapshot: Snapshot, kind = 'edit'): void {
    if (latest.current.disabled) return;
    if (latest.current.maxLength !== undefined && snapshot.value.length > latest.current.maxLength) {
      pending.current = null;
      paint(current.current, document.activeElement === rootRef.current);
      return;
    }
    const before = pending.current ?? { kind, caret: current.current.caret };
    pending.current = null;
    if (snapshot.value === current.current.value) {
      current.current = snapshot;
      paint(snapshot, document.activeElement === rootRef.current);
      return;
    }
    const now = Date.now();
    const previous = group.current;
    const merge = historyIndex.current > 0 && before.kind === 'insertText' && previous?.kind === 'insertText'
      && now - previous.time < 750 && before.caret.anchor === previous.caret.anchor && before.caret.focus === previous.caret.focus;
    history.current[historyIndex.current] = { value: current.current.value, caret: before.caret };
    history.current = history.current.slice(0, historyIndex.current + 1);
    if (merge) history.current[historyIndex.current] = snapshot;
    else { history.current.push(snapshot); historyIndex.current++; }
    // Bounded per-component history. Snapshots contain plain text, never DOM nodes.
    if (history.current.length > 200) { history.current.shift(); historyIndex.current--; }
    group.current = { kind: before.kind, time: now, caret: snapshot.caret };
    current.current = snapshot;
    paint(snapshot, true);
    latest.current.onChange(snapshot.value);
  }
  function insert(text: string, kind = 'insert'): void {
    if (latest.current.disabled) return;
    capture(kind);
    commit(replaceSelection(current.current.value, selection(), text, latest.current.map), kind);
  }
  function remove(backward: boolean): void {
    if (latest.current.disabled) return;
    capture('delete');
    commit(deleteSelection(current.current.value, selection(), backward, latest.current.map), 'delete');
  }
  function undo(redo = false): void {
    if (latest.current.disabled || composing.current) return;
    const next = historyIndex.current + (redo ? 1 : -1);
    if (next < 0 || next >= history.current.length) return;
    history.current[historyIndex.current] = { ...current.current, caret: selection() };
    historyIndex.current = next;
    current.current = history.current[next];
    pending.current = null;
    group.current = null;
    paint(current.current, true);
    latest.current.onChange(current.current.value);
  }
  function input(kind?: string): void {
    if (composing.current || latest.current.disabled || !rootRef.current) return;
    const value = readContent(rootRef.current);
    const caret = readCaret(rootRef.current) ?? current.current.caret;
    commit({ value, caret }, kind ?? pending.current?.kind ?? 'insertText');
  }
  function beforeInput(event: InputEvent): void {
    if (latest.current.disabled) { event.preventDefault(); return; }
    if (composing.current || event.isComposing) return;
    if (!event.cancelable) { capture(event.inputType); return; }
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault(); undo(event.inputType === 'historyRedo'); return;
    }
    if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') {
      event.preventDefault(); insert('\n', 'newline'); return;
    }
    if (event.inputType === 'deleteContentBackward' || event.inputType === 'deleteContentForward') {
      event.preventDefault(); remove(event.inputType === 'deleteContentBackward'); return;
    }
    // Rich formatting is outside this plain-text component's contract.
    if (event.inputType.startsWith('format')) { event.preventDefault(); return; }
    capture(event.inputType);
  }
  const actions = useRef({ beforeInput, saveSelection });
  actions.current = { beforeInput, saveSelection };
  useEffect(() => {
    const root = rootRef.current!;
    const before = (event: InputEvent) => actions.current.beforeInput(event);
    const save = () => actions.current.saveSelection();
    root.addEventListener('beforeinput', before);
    document.addEventListener('selectionchange', save);
    return () => {
      root.removeEventListener('beforeinput', before);
      document.removeEventListener('selectionchange', save);
    };
  }, []);

  useLayoutEffect(() => {
    const value = normalize(options.value);
    const external = value !== current.current.value;
    if (composing.current && !external) return;
    if (external) composing.current = false;
    const root = rootRef.current!;
    const active = document.activeElement === root ? readCaret(root) : null;
    if (external || !initialized.current) {
      const end = value.length;
      const caret = initialized.current
        ? { anchor: Math.min(current.current.caret.anchor, end), focus: Math.min(current.current.caret.focus, end) }
        : { anchor: end, focus: end };
      current.current = { value, caret };
      history.current = [current.current]; historyIndex.current = 0;
      group.current = null; pending.current = null;
      initialized.current = true;
    } else if (active) current.current = { ...current.current, caret: active };
    // Parent echo does not rerender this DOM island; suggestion changes do.
    if (external || root.dataset.renderedMap !== 'ready' || mapRef.current !== options.map) {
      paint(current.current, !!active);
      root.dataset.renderedMap = 'ready';
      mapRef.current = options.map;
    }
  }, [options.value, options.map]);

  function compositionStart(): void {
    capture('composition');
    composing.current = true;
  }
  function compositionEnd(): void {
    composing.current = false;
    // Native final input may follow compositionend; defer normalization to its end.
    queueMicrotask(() => { if (rootRef.current) input('composition'); });
  }
  function clipboard(event: React.ClipboardEvent, cut = false): void {
    const caret = rootRef.current && readCaret(rootRef.current);
    if (!caret || caret.anchor === caret.focus) return;
    event.preventDefault();
    const [from, to] = selectionBounds(current.current.value, caret, latest.current.map);
    event.clipboardData.setData('text/plain', current.current.value.slice(from, to));
    if (cut && !latest.current.disabled) {
      capture('cut');
      commit(replaceSelection(current.current.value, caret, '', latest.current.map), 'cut');
    }
  }
  function keyDown(event: React.KeyboardEvent): void {
    if (latest.current.disabled) { event.preventDefault(); return; }
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(event.shiftKey); }
    else if (modifier && event.key.toLowerCase() === 'y') { event.preventDefault(); undo(true); }
    else if (modifier && ['b', 'i', 'u'].includes(event.key.toLowerCase())) event.preventDefault();
    else if (event.key === 'Enter') { event.preventDefault(); insert('\n', 'newline'); }
    else if (!modifier && !event.altKey && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault(); remove(event.key === 'Backspace');
    }
  }
  function drop(event: React.DragEvent): void {
    event.preventDefault();
    if (latest.current.disabled) return;
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    const point = doc.caretPositionFromPoint?.(event.clientX, event.clientY);
    const range = point ? document.createRange() : document.caretRangeFromPoint(event.clientX, event.clientY);
    if (point && range) { range.setStart(point.offsetNode, point.offset); range.collapse(true); }
    if (range && rootRef.current?.contains(range.startContainer)) {
      const selected = window.getSelection(); selected?.removeAllRanges(); selected?.addRange(range);
    }
    const text = event.dataTransfer.getData('text/plain');
    if (text) insert(text, 'drop');
  }
  return {
    rootRef,
    focus: () => { if (!latest.current.disabled && rootRef.current) { rootRef.current.focus(); restoreCaret(rootRef.current, current.current.caret); } },
    getValue: () => current.current.value,
    insertKey: (id: string): boolean => {
      if (latest.current.disabled || !latest.current.map.has(id)) return false;
      insert(`[${id}]`, 'key'); return true;
    },
    onInput: () => input(), onKeyDown: keyDown, onKeyUp: saveSelection, onMouseUp: saveSelection,
    onCompositionStart: compositionStart, onCompositionEnd: compositionEnd,
    onPaste: (event: React.ClipboardEvent) => {
      event.preventDefault();
      const text = event.clipboardData.getData('text/plain');
      if (text) insert(text, 'paste');
    },
    onCopy: (event: React.ClipboardEvent) => clipboard(event),
    onCut: (event: React.ClipboardEvent) => clipboard(event, true),
    onDrop: drop,
    onDragStart: (event: React.DragEvent) => { event.preventDefault(); },
    onClick: (event: React.MouseEvent) => {
      const chip = (event.target as HTMLElement).closest('[data-template-key]');
      if (chip && rootRef.current && !latest.current.disabled) {
        rootRef.current.focus();
        const range = document.createRange(); range.setStartAfter(chip); range.collapse(true);
        const selected = window.getSelection(); selected?.removeAllRanges(); selected?.addRange(range);
      }
      saveSelection();
    },
  };
}
