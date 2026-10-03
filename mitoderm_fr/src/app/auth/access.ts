import { checkEditPermission, TOKEN_KEY } from "./api";

export const LOGIN_EVENT = "mitoderm-editor-login";
export type LoginRequest = { message: string; finish: (allowed: boolean) => void };
// Удержание клавиш не должно создавать несколько форм и запросов.
let pending = false;

// Форма живёт в React, а горячая клавиша — вне React; событие соединяет их.
function askLogin(message = "") {
  return new Promise<boolean>((finish) => {
    window.dispatchEvent(new CustomEvent<LoginRequest>(LOGIN_EVENT, { detail: { message, finish } }));
  });
}

// Callback выполняется только после положительной серверной проверки.
export function requestEditAccess(onAllowed: () => void) {
  if (pending) return;
  pending = true;
  void (async () => {
    try {
      let allowed = false;
      if (localStorage.getItem(TOKEN_KEY)) {
        try {
          allowed = await checkEditPermission();
        } catch (error) {
          // При недоступном сервере или отказе показываем причину, а не открываем редактор.
          allowed = await askLogin(error instanceof Error ? error.message : "Ошибка проверки прав");
          if (allowed) onAllowed();
          return;
        }
      }
      if (!allowed) allowed = await askLogin();
      if (allowed) onAllowed();
    } finally {
      pending = false;
    }
  })();
}
