import { useSyncExternalStore } from "react";
import { AUTH_LOST_EVENT, AUTH_VALID_EVENT, isEditorAuthenticated } from "./api";

// Все тексты получают одно состояние входа; отдельные запросы для каждого текста не нужны.
function subscribe(notify: () => void) {
  window.addEventListener(AUTH_VALID_EVENT, notify);
  window.addEventListener(AUTH_LOST_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(AUTH_VALID_EVENT, notify);
    window.removeEventListener(AUTH_LOST_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

// При серверном рендеринге вход ещё не проверен.
export function useEditorAuthenticated() {
  return useSyncExternalStore(subscribe, isEditorAuthenticated, () => false);
}
