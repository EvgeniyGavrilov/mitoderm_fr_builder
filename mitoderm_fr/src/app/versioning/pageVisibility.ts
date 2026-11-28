import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { capturePageScroll } from './preservePageScroll';

let visible = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) visible = false;
  };
}

const inactiveSubscribe = () => () => {};
const inactiveSnapshot = () => false;
const snapshot = () => visible;

export function setHiddenPageBlocksVisible(value: boolean) {
  if (value === visible) return;
  const restoreScroll = capturePageScroll();
  visible = value;
  flushSync(() => listeners.forEach(listener => listener()));
  restoreScroll();
}

export function useHiddenPageBlocksVisible() {
  const editor = import.meta.env.DEV && import.meta.env.MODE === 'versions';
  return useSyncExternalStore(editor ? subscribe : inactiveSubscribe, editor ? snapshot : inactiveSnapshot, inactiveSnapshot);
}
