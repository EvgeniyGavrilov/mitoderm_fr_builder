import { useEffect, useRef, useState } from "react";
import { clearToken, editorFetch, TOKEN_KEY } from "./api";

// Горячая клавиша работает даже при закрытом чате и внутри текстового поля.
export function LogoutShortcut() {
  const pending = useRef(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const logout = async (event: KeyboardEvent) => {
      const isQuitShortcut = event.ctrlKey && (event.code === "KeyQ" || event.key === "q" || event.key === "Q");
      if (!isQuitShortcut || event.isComposing) return;
      event.preventDefault();
      if (event.repeat || pending.current || !localStorage.getItem(TOKEN_KEY)) return;
      pending.current = true;
      setError("");
      try {
        // JWT ещё нужен Go, чтобы найти папку и процесс именно этого пользователя.
        const response = await editorFetch("/ui-builder/agent/logout-all", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!response.ok) throw new Error(await response.text());
        // Только после выхода агента скрываем чат и снимаем выделения редактора.
        clearToken();
      } catch (cause) {
        // При недоступном сервере нельзя утверждать, что аккаунт OpenAI отключён.
        setError(`Не удалось завершить выход из OpenAI: ${cause instanceof Error ? cause.message : "ошибка сети"}. Повторите Ctrl + Q.`);
      } finally {
        pending.current = false;
      }
    };
    window.addEventListener("keydown", logout, true);
    return () => window.removeEventListener("keydown", logout, true);
  }, []);
  return error ? <div role="alert" style={{ position: "fixed", bottom: 16, left: 16, zIndex: 2147483647, background: "#202020", color: "white", padding: 16 }}>{error}</div> : null;
}
