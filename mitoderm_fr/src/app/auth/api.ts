// JWT хранится отдельно от настроек компонентов; пароль никогда не сохраняется.
export const TOKEN_KEY = "mitoderm-editor-token";
export const AUTH_LOST_EVENT = "mitoderm-editor-auth-lost";

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  // Уже открытый редактор тоже должен закрыться после отказа сервера.
  window.dispatchEvent(new Event(AUTH_LOST_EVENT));
}

// Единая точка запросов к Go. На внешние адреса токен отправить нельзя.
export async function editorFetch(path: string, options: RequestInit = {}) {
  if (!path.startsWith("/ui-builder/")) throw new Error("Ожидался адрес API редактора");
  const headers = new Headers(options.headers);
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers, redirect: "error" });
  if (response.status === 401 || response.status === 403) clearToken();
  return response;
}

// Проверяем права на сервере при каждом входе в редактирование.
export async function checkEditPermission() {
  const response = await editorFetch("/ui-builder/auth/permissions");
  if (response.status === 401) return false;
  if (!response.ok) throw new Error(response.status === 403 ? "Нет права редактирования" : "Не удалось проверить права. Проверьте Go-сервис.");
  const result = await response.json();
  if (result.canEdit !== true) throw new Error("Нет права редактирования");
  return true;
}
