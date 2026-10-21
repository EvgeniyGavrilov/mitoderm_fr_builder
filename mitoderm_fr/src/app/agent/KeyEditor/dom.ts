import { parts, type Caret } from './model';

/** Browser-managed contenteditable is an isolated DOM island, never React children. */
export function renderContent(root: HTMLElement, value: string, map: Map<string, string>, invalidKeys?: ReadonlySet<string>): void {
  const fragment = document.createDocumentFragment();
  for (const part of parts(value, map)) {
    if (part.kind === 'text') fragment.append(document.createTextNode(part.text));
    else {
      fragment.append(document.createTextNode(''));
      const chip = document.createElement('span');
      chip.setAttribute('contenteditable', 'false');
      chip.className = 'key-chip';
      chip.dataset.templateKey = part.id;
      chip.title = invalidKeys?.has(part.id) ? (part.id.startsWith('image_') ? 'Изображение удалено или недоступно' : 'Источник Figma удалён или недоступен') : `[${part.id}]`;
      if (invalidKeys?.has(part.id)) { chip.classList.add('key-chip--invalid'); chip.setAttribute('aria-invalid','true'); }
      chip.textContent = part.label;
      fragment.append(chip, document.createTextNode(''));
    }
  }
  // A visual caret anchor after a final newline; it is not part of the value.
  if (!value || value.endsWith('\n')) {
    const placeholder = document.createElement('br');
    placeholder.dataset.caret = 'true';
    fragment.append(placeholder);
  }
  root.replaceChildren(fragment);
  root.dataset.empty = String(!value);
}

export function readContent(root: Node): string {
  if (root.nodeType === Node.TEXT_NODE) return root.textContent ?? '';
  if (root instanceof HTMLElement) {
    if (root.dataset.caret) return '';
    if (root.hasAttribute('data-template-key')) return `[${root.dataset.templateKey}]`;
    if (root.tagName === 'BR') return '\n';
  }
  let result = '';
  let previousBlock = false;
  root.childNodes.forEach((child, index) => {
    const block = child instanceof HTMLElement && /^(DIV|P)$/.test(child.tagName);
    if (index && (previousBlock || (block && !result.endsWith('\n')))) result += '\n';
    const emptyLine = block && child.childNodes.length === 1 && child.firstChild?.nodeName === 'BR';
    result += emptyLine ? '' : readContent(child);
    previousBlock = block;
  });
  return result.replace(/\r\n?/g, '\n');
}

export function readCaret(root: HTMLElement): Caret | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) return null;
  const selectedRange = selection.getRangeAt(0);
  const forward = selection.anchorNode === selectedRange.startContainer && selection.anchorOffset === selectedRange.startOffset;
  const offset = (node: Node, position: number, end: boolean): number => {
    const range = document.createRange();
    range.selectNodeContents(root);
    const chip = (node instanceof Element ? node : node.parentElement)?.closest('[data-template-key]');
    if (chip && root.contains(chip)) {
      if (end || selection.isCollapsed) range.setEndAfter(chip);
      else range.setEndBefore(chip);
    } else range.setEnd(node, position);
    return readContent(range.cloneContents()).length;
  };
  return { anchor: offset(selection.anchorNode!, selection.anchorOffset, !forward), focus: offset(selection.focusNode!, selection.focusOffset, forward) };
}

export function restoreCaret(root: HTMLElement, caret: Caret): void {
  const point = (position: number): [Node, number] => {
    let offset = 0;
    for (let index = 0; index < root.childNodes.length; index++) {
      const node = root.childNodes[index];
      if (node instanceof Text) {
        if (position <= offset + node.length) return [node, Math.max(0, position - offset)];
        offset += node.length;
      } else if (node instanceof HTMLElement && node.hasAttribute('data-template-key')) {
        const length = `[${node.dataset.templateKey}]`.length;
        if (position <= offset) return [root, index];
        if (position <= offset + length) return [root, index + 1];
        offset += length;
      } else if (node instanceof HTMLElement && node.dataset.caret) return [root, index];
    }
    return [root, root.childNodes.length];
  };
  const [anchor, anchorOffset] = point(caret.anchor);
  const [focus, focusOffset] = point(caret.focus);
  window.getSelection()?.setBaseAndExtent(anchor, anchorOffset, focus, focusOffset);
}
