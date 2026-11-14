import { checkEditPermission, TOKEN_KEY } from "./api";

export const LOGIN_EVENT = "mitoderm-editor-login";
export type LoginRequest = { message: string; finish: (allowed: boolean) => void };
// Удержание клавиш не должно создавать несколько форм и запросов.
let pending: { onAllowed: () => void } | null = null;

// Форма живёт в React, а горячая клавиша — вне React; событие соединяет их.
function askLogin(message = "") {
  return new Promise<boolean>((finish) => {
    const event = new CustomEvent<LoginRequest>(LOGIN_EVENT, { cancelable: true, detail: { message, finish } });
    window.dispatchEvent(event);
    // During remount/HMR the overlay may be absent: never leave a permanent pending lock.
    if (!event.defaultPrevented) finish(false);
  });
}

// Callback выполняется только после положительной серверной проверки.
export function requestEditAccess(onAllowed: () => void) {
  if (pending) { pending.onAllowed = onAllowed; return; }
  const request = { onAllowed }; pending = request;
  void (async () => {
    try {
      let allowed = false;
      if (localStorage.getItem(TOKEN_KEY)) {
        try {
          allowed = await checkEditPermission();
        } catch (error) {
          // При недоступном сервере или отказе показываем причину, а не открываем редактор.
          allowed = await askLogin(error instanceof Error ? error.message : "Ошибка проверки прав");
          if (allowed) request.onAllowed();
          return;
        }
      }
      if (!allowed) allowed = await askLogin();
      if (allowed) request.onAllowed();
    } finally {
      if (pending === request) pending = null;
    }
  })();
}
