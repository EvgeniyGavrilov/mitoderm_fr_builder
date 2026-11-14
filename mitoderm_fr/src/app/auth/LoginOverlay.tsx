import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { LOGIN_EVENT, type LoginRequest } from "./access";
import { checkEditPermission, clearToken, editorFetch, TOKEN_KEY } from "./api";
import "./LoginOverlay.css";

// Одна форма на приложение. Native dialog блокирует фон и удерживает фокус.
export function LoginOverlay() {
  const [request, setRequest] = useState<LoginRequest | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef<LoginRequest | null>(null);
  const submitting = useRef(false);

  function close(allowed = false) {
    // Обнуляем ссылку до callback, чтобы поздний ответ не открыл отменённый редактор.
    const previous = current.current;
    current.current = null;
    setRequest(null);
    previous?.finish(allowed);
  }

  useEffect(() => {
    const open = (event: Event) => {
      event.preventDefault(); // Acknowledge ownership of this login request.
      const next = (event as CustomEvent<LoginRequest>).detail;
      current.current = next;
      setError(next.message);
      setRequest(next);
    };
    window.addEventListener(LOGIN_EVENT, open);
    return () => {
      window.removeEventListener(LOGIN_EVENT, open);
      current.current?.finish(false);
      current.current = null;
    };
  }, []);

  useEffect(() => {
    if (request) dialog.current?.showModal();
  }, [request]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const attempt = current.current;
    const fields = new FormData(event.currentTarget);
    try {
      const response = await editorFetch("/ui-builder/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: fields.get("login"), password: fields.get("password") }),
      });
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      // Escape мог закрыть форму пока сервер проверял пароль.
      if (current.current !== attempt) return;
      if (typeof data.token !== "string" || !data.token) throw new Error("Сервер не вернул JWT");
      localStorage.setItem(TOKEN_KEY, data.token);
      // Даже после входа право на редактирование подтверждаем отдельным запросом.
      if (!await checkEditPermission()) throw new Error("Не удалось подтвердить вход");
      if (current.current === attempt) close(true);
    } catch (cause) {
      clearToken();
      if (current.current === attempt) setError(cause instanceof Error ? cause.message : "Не удалось войти");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!request) return null;
  return createPortal(
    <dialog ref={dialog} className="editor-login-overlay" aria-labelledby="editor-login-title"
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <form className="editor-login-card" onSubmit={login}>
        <h2 id="editor-login-title">Вход для редактирования</h2>
        <label>Логин<input name="login" autoComplete="username" required autoFocus /></label>
        <label>Пароль<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Проверяем…" : "Войти"}</button>
        <button type="button" onClick={() => close()}>Отмена</button>
      </form>
    </dialog>, document.body,
  );
}
