import { checkReviewPermission, clearReviewSession, hasReviewToken, isReviewAuthenticated } from '@i18n/review/session';

// JWT хранится отдельно от настроек компонентов; пароль никогда не сохраняется.
export const TOKEN_KEY = "mitoderm-editor-token";
export const AUTH_VALID_EVENT = "mitoderm-editor-auth-valid";
export const AUTH_LOST_EVENT = "mitoderm-editor-auth-lost";

// Запоминаем только JWT, права которого уже подтвердил Go, а не любую строку из хранилища.
let verifiedToken: string | null = null;
export function isEditorAuthenticated() {
  if (import.meta.env.MODE === 'review') return isReviewAuthenticated();
  return verifiedToken !== null && verifiedToken === localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  if (import.meta.env.MODE === 'review') {
    clearReviewSession();
    window.dispatchEvent(new Event(AUTH_LOST_EVENT));
    return;
  }
  verifiedToken = null;
  localStorage.removeItem(TOKEN_KEY);
  // Уже открытый редактор тоже должен закрыться после отказа сервера.
  window.dispatchEvent(new Event(AUTH_LOST_EVENT));
}

// Единая точка запросов к Go. На внешние адреса токен отправить нельзя.
export async function editorFetch(path: string, options: RequestInit = {}) {
  if (import.meta.env.MODE === 'review') throw new Error('На AWS доступно только сохранение переводов');
  if (!path.startsWith("/ui-builder/")) throw new Error("Ожидался адрес API редактора");
  const headers = new Headers(options.headers);
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers, redirect: "error" });
  options.signal?.throwIfAborted();
  // Поздний отказ старому JWT не должен удалять токен нового входа.
  if ((response.status === 401 || response.status === 403) && localStorage.getItem(TOKEN_KEY) === token) clearToken();
  return response;
}

// Проверяем права на сервере при каждом входе в редактирование.
export async function checkEditPermission() {
  if (import.meta.env.MODE === 'review') {
    try {
      const allowed = await checkReviewPermission();
      window.dispatchEvent(new Event(allowed ? AUTH_VALID_EVENT : AUTH_LOST_EVENT));
      return allowed;
    } catch (error) {
      window.dispatchEvent(new Event(AUTH_LOST_EVENT));
      throw error;
    }
  }
  const token = localStorage.getItem(TOKEN_KEY);
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error("Истекло время проверки прав. Проверьте Go-сервис и повторите вход.");
      controller.abort(error); reject(error);
    }, 10000);
  });
  try {
    return await Promise.race([timeout, (async () => {
      const response = await editorFetch("/ui-builder/auth/permissions", { signal: controller.signal });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(response.status === 403 ? "Нет права редактирования" : "Не удалось проверить права. Проверьте Go-сервис.");
      const result = await response.json();
      controller.signal.throwIfAborted();
      if (result.canEdit !== true) throw new Error("Нет права редактирования");
      // A timed-out or previous-session response must never authorize editing later.
      if (!token || localStorage.getItem(TOKEN_KEY) !== token) return false;
      verifiedToken = token;
      window.dispatchEvent(new CustomEvent(AUTH_VALID_EVENT, { detail: token }));
      return true;
    })()]);
  } finally { clearTimeout(timer!); }
}

export function hasEditorToken() {
  return import.meta.env.MODE === 'review' ? hasReviewToken() : Boolean(localStorage.getItem(TOKEN_KEY));
}
