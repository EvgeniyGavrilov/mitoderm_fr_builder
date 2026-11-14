import { requestEditAccess } from "../auth/access";
import { AUTH_LOST_EVENT } from "../auth/api";
import { ACTIVATE_TEXT_EVENT, clearTextSelection } from "./textSelection";

type Target = {
  start: HTMLElement;
  contains: (node: Node) => boolean;
  update: (hovered: boolean, selected: boolean) => void;
};
const targets = new Set<Target>();
let selected: Target | null = null;
let hovered: Target | null = null;
let pointer: Node | null = null;
let pointerPosition: { x: number; y: number } | null = null;
let controlHeld = false;

function notify() {
  // A pinned selection owns the outline. Ctrl+E can still switch to the hovered
  // target, but Ctrl alone must not draw a second component outline.
  targets.forEach((target) => target.update(selected === null && target === hovered, target === selected));
}
function find(node: Node | null) {
  if (!node || (node instanceof Element && node.closest(".version-tools-row, [data-editor-tools]"))) return null;
  let match: Target | null = null;
  for (const target of targets) {
    if (target.contains(node) && (!match || match.start.compareDocumentPosition(target.start) & Node.DOCUMENT_POSITION_FOLLOWING)) match = target;
  }
  return match;
}

/** Selection owns Ctrl+E over a component, even if an insertion button retained hover/focus. */
export function isPointerOverVersionTarget() {
  return find(currentPointer()) !== null;
}
function currentPointer() {
  if (pointerPosition && typeof document.elementFromPoint === "function") {
    pointer = document.elementFromPoint(pointerPosition.x, pointerPosition.y);
  }
  return pointer?.isConnected ? pointer : null;
}
function move(event: PointerEvent) {
  if (event.type === "pointerdown" && event.button !== 0) return;
  pointer = event.target instanceof Node ? event.target : null;
  pointerPosition = Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
    ? { x: event.clientX, y: event.clientY } : null;
  controlHeld = event.ctrlKey;
  hovered = controlHeld ? find(pointer) : null;
  notify();
}
// После scroll меняется элемент под мышью, даже если pointermove не произошло.
function refreshPointer() {
  if (!pointerPosition || typeof document.elementFromPoint !== "function") return;
  pointer = document.elementFromPoint(pointerPosition.x, pointerPosition.y);
  hovered = controlHeld ? find(pointer) : null;
  notify();
}
function key(event: KeyboardEvent) {
  if (event.type === "keydown" && event.ctrlKey && (event.code === "KeyE" || event.key.toLowerCase() === "e")) {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.metaKey) return;
    const target = find(currentPointer());
    if (!target) return;
    event.preventDefault();
    // Other window listeners must not turn the same shortcut into an insertion.
    event.stopImmediatePropagation();
    resetSelection();
    requestEditAccess(() => {
      // Компонент мог исчезнуть, пока пользователь вводил пароль.
      if (!targets.has(target)) return;
      selected = target;
      hovered = null;
      notify();
    });
    return;
  }
  if (event.key !== "Control") return;
  controlHeld = event.type === "keydown";
  hovered = controlHeld ? find(currentPointer()) : null;
  notify();
}
function leave(event?: PointerEvent) {
  // Captured blur from a field is not the browser window losing focus.
  if (event?.type === "blur" && event.target !== window) return;
  if (event?.relatedTarget) return;
  pointer = null;
  pointerPosition = null;
  hovered = null;
  controlHeld = false;
  notify();
}
// Stop application actions before React handlers while keeping editor tools usable.
function guard(event: Event) {
  const node = event.target;
  if (!(node instanceof Element) || node.closest(".version-tools-row, [data-editor-tools]")) return;
  const inspecting = selected?.contains(node) || node.closest('[data-version-inspection="true"]')
    || (event.type === "submit" && node.querySelector('[data-version-inspection="true"]'));
  if (!inspecting) return;
  if (event instanceof KeyboardEvent && (event.key === "Tab" || event.key === "Control" || (event.ctrlKey && event.code === "KeyE"))) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.type === "dblclick") {
    // Activate the editor directly, without invoking application dblclick handlers.
    node.closest('[data-editable-text="true"]')?.dispatchEvent(new Event(ACTIVATE_TEXT_EVENT));
  }
}
const guardedEvents = ["click", "auxclick", "dblclick", "pointerdown", "mousedown", "pointerup", "mouseup", "submit", "reset", "beforeinput", "input", "change", "keydown", "keyup", "keypress"];

function resetSelection() {
  selected = null;
  hovered = null;
  clearTextSelection();
  notify();
}

function listen(add: boolean) {
  const method = add ? "addEventListener" : "removeEventListener";
  window[method](AUTH_LOST_EVENT, resetSelection);
  window[method]("pointerdown", move as EventListener, true);
  window[method]("pointermove", move as EventListener, true);
  window[method]("pointerout", leave as EventListener, true);
  // Capture учитывает также прокрутку вложенных контейнеров; событие scroll не всплывает.
  window[method]("scroll", refreshPointer, true);
  window[method]("resize", refreshPointer);
  window[method]("blur", leave as EventListener, true);
  window[method]("keydown", key as EventListener, true);
  window[method]("keyup", key as EventListener, true);
  guardedEvents.forEach((name) => window[method](name, guard, true));
}

/** Select only the innermost enabled component, including fragment implementations. */
export function registerVersionTarget(target: Target) {
  if (!targets.size) listen(true);
  targets.add(target);
  return {
    close() {
      if (selected === target) selected = null;
      hovered = null;
      notify();
    },
    dispose() {
      targets.delete(target);
      if (selected === target) selected = null;
      if (hovered === target) hovered = null;
      if (!targets.size) { listen(false); pointer = null; pointerPosition = null; controlHeld = false; }
      notify();
    },
  };
}
