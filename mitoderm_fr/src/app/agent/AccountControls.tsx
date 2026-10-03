import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";

// Только публичные данные: access/refresh tokens не передаются браузеру.
export type CodexAccount = { type: string; email?: string; planType?: string };
export type CodexLogin = { loginId: string; authUrl: string };

// Не позволяем превратить ссылку входа в исполняемый URL.
function loginURL(value?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && ["auth.openai.com", "chatgpt.com"].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}

export function AccountControls({ account, login, disabled, run }: {
  account?: CodexAccount | null;
  login?: CodexLogin | null;
  disabled: boolean;
  run: (action: string) => Promise<boolean>;
}) {
  const url = loginURL(login?.authUrl);
  const popup = useRef<Window | null>(null);
  const navigated = useRef<string | null>(null);
  const [fallback, setFallback] = useState(false);

  function closePopup() {
    try { popup.current?.close(); } catch { /* Окно может уже быть закрыто. */ }
    popup.current = null;
    navigated.current = null;
  }

  useEffect(() => () => closePopup(), []);
  useEffect(() => {
    if (account) closePopup();
  }, [account?.email, account?.type]);

  useEffect(() => {
    if (!login) { setFallback(false); return; }
    if (!url) { closePopup(); return; }
    // После перезагрузки страницы нет ссылки на прежнее окно — сразу даём запасную ссылку.
    if (!popup.current || popup.current.closed) { setFallback(true); return; }
    try {
      if (navigated.current !== login.loginId) {
        popup.current.location.replace(url);
        navigated.current = login.loginId;
      }
    } catch {
      closePopup();
      setFallback(true);
      return;
    }
    const timer = window.setTimeout(() => setFallback(true), 5000);
    return () => window.clearTimeout(timer);
  }, [login?.loginId, url]);

  async function startLogin() {
    closePopup();
    setFallback(false);
    // Открываем синхронно по клику, до сетевого запроса: иначе браузер блокирует popup.
    try {
      popup.current = window.open("about:blank", "_blank", "popup,width=520,height=720");
      if (popup.current) {
        popup.current.opener = null;
        popup.current.document.title = "Вход в OpenAI";
        popup.current.document.body.textContent = "Подготавливаем вход в OpenAI…";
      }
    } catch { closePopup(); }
    if (!await run("login")) closePopup();
  }

  async function logout() {
    if (await run("logout")) closePopup();
  }
  return <div className="agent-connect" aria-label="Аккаунт OpenAI">
    {account ? <>
      <p>OpenAI: <strong>{account.email || account.type}</strong>{account.planType ? ` · ${account.planType}` : ""}</p>
      <button disabled={disabled} onClick={() => void logout()}>Выйти из OpenAI</button>
    </> : login ? <>
      {!url ? <p role="alert">Некорректный адрес входа</p> : <>
        <p role="status">{fallback ? "Если окно входа не открылось, воспользуйтесь ссылкой ниже." : "Завершите вход в окне OpenAI. Аккаунт появится здесь автоматически."}</p>
        {fallback && <a className="agent-login-link" href={url} target="_blank" rel="noopener noreferrer">
          Открыть вход в OpenAI <ExternalLink size={16} aria-hidden="true" />
        </a>}
      </>}
      <button disabled={disabled} onClick={() => void logout()}>Отменить вход</button>
    </> : <button disabled={disabled} onClick={() => void startLogin()}>Войти в OpenAI</button>}
  </div>;
}
