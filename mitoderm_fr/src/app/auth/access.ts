import { checkEditPermission, TOKEN_KEY } from "./api";

export const LOGIN_EVENT = "mitoderm-editor-login";
export type LoginRequest = { message: string; finish: (allowed: boolean) => void };
// Удержание клавиш не должно создавать несколько форм и запросов.
type AccessTrace = (stage: string, details?: Record<string, unknown>) => void;
let pending: { onAllowed: () => void; trace: AccessTrace } | null = null;

// Форма живёт в React, а горячая клавиша — вне React; событие соединяет их.
function askLogin(message: string, trace: AccessTrace) {
  trace("login-requested", { afterPermissionError: Boolean(message) });
  return new Promise<boolean>((finish) => {
    const event = new CustomEvent<LoginRequest>(LOGIN_EVENT, { cancelable: true, detail: { message, finish } });
    window.dispatchEvent(event);
    // During remount/HMR the overlay may be absent: never leave a permanent pending lock.
    if (!event.defaultPrevented) { trace("login-overlay-unavailable"); finish(false); }
  });
}

// Callback выполняется только после положительной серверной проверки.
export function requestEditAccess(onAllowed: () => void, trace: AccessTrace = () => {}) {
  if (pending) {
    pending.trace("access-superseded");
    pending.onAllowed = onAllowed; pending.trace = trace;
    trace("access-pending-reused"); return;
  }
  const request = { onAllowed, trace }; pending = request;
  const log: AccessTrace = (stage, details) => request.trace(stage, details);
  void (async () => {
    try {
      let allowed = false;
      log("access-started", { hasToken: Boolean(localStorage.getItem(TOKEN_KEY)) });
      if (localStorage.getItem(TOKEN_KEY)) {
        try {
          log("permission-check-started");
          allowed = await checkEditPermission();
          log("permission-check-finished", { allowed });
        } catch (error) {
          log("permission-check-failed", { errorType: error instanceof Error ? error.name : typeof error });
          // При недоступном сервере или отказе показываем причину, а не открываем редактор.
          allowed = await askLogin(error instanceof Error ? error.message : "Ошибка проверки прав", log);
          log("access-finished", { allowed });
          if (allowed) request.onAllowed();
          return;
        }
      }
      if (!allowed) allowed = await askLogin("", log);
      log("access-finished", { allowed });
      if (allowed) request.onAllowed();
    } finally {
      log("access-pending-cleared");
      if (pending === request) pending = null;
    }
  })();
}
