import { useEffect, useRef, useState } from "react";

type Session = {status: string; email?: string; authUrl?: string; error?: string; access?: {url: string; accessible: boolean}};
type Request = (path: string, body?: unknown, signal?: AbortSignal) => Promise<Session>;
function safeLogin(value?: string) {
  try { const url = new URL(value ?? ""); return url.protocol === "https:" && ["figma.com", "www.figma.com"].includes(url.host) && !url.username && !url.password ? url.href : null; }
  catch { return null; }
}

// Небольшой UI общего HTTP-контракта: способ авторизации выбирается на сервере.
export function FigmaPanel({request, disabled}: {request: Request; disabled: boolean}) {
  const [session, setSession] = useState<Session>({status: "notConnected"});
  const [url, setURL] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const revision = useRef(0);
  const mutation = useRef(false);
  const popup = useRef<Window | null>(null);
  useEffect(() => {
    if (disabled) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      const operation = revision.current;
      try {
        if (mutation.current) return;
        const value = await request("figma/session", undefined, controller.signal);
        if (!controller.signal.aborted && operation === revision.current) setSession(value);
      } catch (reason) { if (!controller.signal.aborted && operation === revision.current) setError(reason instanceof Error ? reason.message : String(reason)); }
      finally { if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), 2000); }
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [request, disabled]);
  useEffect(() => () => { popup.current?.close(); }, []);
  useEffect(() => { if (session.status === "connected") { popup.current?.close(); popup.current = null; } }, [session.status]);

  async function run(action: "login" | "check") {
    mutation.current = true;
    const operation = ++revision.current;
    setPending(true); setError("");
    setSession(previous => ({...previous, access: undefined}));
    if (action === "login") {
      // Создаем окно в обработчике клика, чтобы браузер не блокировал его после HTTP-запроса.
      try { popup.current?.close(); popup.current = window.open("about:blank", "_blank", "popup,width=520,height=720"); if (popup.current) popup.current.opener = null; } catch { popup.current = null; }
    }
    try {
      const value = await request(`figma/session/${action}`, action === "check" ? {url} : {});
      if (operation !== revision.current) return;
      setSession(value);
      const address = safeLogin(value.authUrl);
      if (action === "login" && popup.current) {
        if (address) popup.current.location.replace(address);
        else { popup.current.close(); popup.current = null; }
      }
    } catch (reason) {
      if (action === "login") { popup.current?.close(); popup.current = null; }
      if (operation === revision.current) setError(reason instanceof Error ? reason.message : String(reason));
    } finally { mutation.current = false; if (operation === revision.current) setPending(false); }
  }
  const loginURL = safeLogin(session.authUrl);
  return <details className="agent-figma-panel"><summary>Figma</summary>
    <p>Вход использует текущий аккаунт Figma в браузере. Сначала войдите в OpenAI в чате.</p>
    {session.email && <p>Аккаунт Figma: <strong>{session.email}</strong></p>}
    <button type="button" disabled={disabled || pending || session.status === "connecting"} onClick={() => void run("login")}>Войти в Figma</button>
    {session.status === "connecting" && <p role="status">Завершите вход в Figma. Аккаунт появится автоматически.</p>}
    {loginURL && <a href={loginURL} target="_blank" rel="noopener noreferrer">Открыть вход в Figma</a>}
    <label>Ссылка на макет Figma<input type="url" value={url} disabled={disabled || pending} onChange={event => setURL(event.target.value)} /></label>
    <button type="button" disabled={disabled || pending || !session.email || !url.trim()} onClick={() => void run("check")}>Проверить доступ</button>
    {session.access?.accessible && session.access.url === url && !error && <p role="status">Доступ подтвержден для указанного файла или элемента.</p>}
    {(error || session.error) && <p role="alert">{error || session.error}</p>}
  </details>;
}
