import { useEffect, useState } from "react";
import { AUTH_LOST_EVENT, AUTH_VALID_EVENT, checkEditPermission, TOKEN_KEY } from "../auth/api";
import { AgentChat } from "./AgentChat";

// Само наличие строки в localStorage не подтверждает вход: ждём ответа Go.
export function AuthenticatedAgentChat() {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let mounted = true;
    const lost = () => setAuthenticated(false);
    const valid = (event: Event) => {
      if ((event as CustomEvent<string>).detail === localStorage.getItem(TOKEN_KEY)) {
        setAuthenticated(true);
      }
    };
    const restore = () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return;
      // После перезагрузки страницы проверяем сохранённый JWT на сервере.
      void checkEditPermission().catch(() => {
        if (mounted && localStorage.getItem(TOKEN_KEY) === token) setAuthenticated(false);
      });
    };
    const changed = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY && event.key !== null) return;
      lost();
      restore();
    };
    window.addEventListener(AUTH_VALID_EVENT, valid);
    window.addEventListener(AUTH_LOST_EVENT, lost);
    window.addEventListener("storage", changed);
    restore();
    return () => {
      mounted = false;
      window.removeEventListener(AUTH_VALID_EVENT, valid);
      window.removeEventListener(AUTH_LOST_EVENT, lost);
      window.removeEventListener("storage", changed);
    };
  }, []);

  // Размонтирование также убирает историю предыдущего пользователя из интерфейса.
  return authenticated ? <AgentChat /> : null;
}
