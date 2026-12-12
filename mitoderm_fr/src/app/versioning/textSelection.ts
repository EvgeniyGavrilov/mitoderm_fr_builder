import { useSyncExternalStore } from "react";

export const ACTIVATE_TEXT_EVENT = "mitoderm-activate-text";

let active: symbol | null = null;
let activeElement: HTMLElement | null = null;
const listeners = new Set<() => void>();

function finishOnKey(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.target instanceof Element && event.target.closest("[data-translation-editor]")) return;
  const focused = document.activeElement;
  if (active !== null && (event.key === "Escape" || event.key === "Enter")) {
    event.preventDefault();
    if (focused === activeElement) activeElement?.blur();
    setActive(null);
  }
  if (event.key === "Escape" && focused instanceof HTMLElement && focused.matches('[data-editable-text="true"]') && !focused.matches("input, textarea, [contenteditable]")) {
    // A mouse click can focus a link without selecting it in the editor.
    // Escape must not leave the browser's focus-visible outline on that link.
    focused.blur();
  }
}

function setActive(next: symbol | null) {
  if (active === next) return;
  if (next === null) activeElement = null;
  active = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  if (!listeners.size) window.addEventListener("keydown", finishOnKey, true);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("keydown", finishOnKey, true);
  };
};

/** One selection across components, portals and React roots; never persisted. */
export function useTextSelection(id: symbol) {
  return useSyncExternalStore(subscribe, () => active === id, () => false);
}

export function selectText(id: symbol, element?: HTMLElement) {
  setActive(id);
  activeElement = element ?? null;
}
export function releaseText(id: symbol) {
  if (active === id) setActive(null);
}

// Выход из авторизованного редактирования снимает выделение текста.
export function clearTextSelection() { setActive(null); }
