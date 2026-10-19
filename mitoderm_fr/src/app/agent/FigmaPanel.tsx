import type { FigmaSource, FigmaOptions } from "./figmaSources";
import { useEffect, useRef, useState } from "react";

type Session = {status: string; email?: string; authUrl?: string; error?: string; access?: {url: string; accessible: boolean}};
type Request = (path: string, body?: unknown, signal?: AbortSignal) => Promise<Session | {source: FigmaSource}>;
function safeLogin(value?: string) {
  try { const url = new URL(value ?? ""); return url.protocol === "https:" && ["figma.com", "www.figma.com"].includes(url.host) && !url.username && !url.password ? url.href : null; }
  catch { return null; }
}

// Небольшой UI общего HTTP-контракта: способ авторизации выбирается на сервере.
export function FigmaPanel({request, disabled, onSource}: {request: Request; disabled: boolean; onSource?: (source:FigmaSource)=>void}) {
  const [session, setSession] = useState<Session>({status: "notConnected"});
  const [name,setName]=useState("");
  const [description,setDescription]=useState("");
  const [added,setAdded]=useState(false);
  const [options,setOptions]=useState<FigmaOptions>({designContext:true,screenshot:true,metadata:false,variables:false});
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
        if (!controller.signal.aborted && operation === revision.current && "status" in value) setSession(value);
      } catch (reason) { if (!controller.signal.aborted && operation === revision.current) setError(reason instanceof Error ? reason.message : String(reason)); }
      finally { if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), 2000); }
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [request, disabled]);
  useEffect(() => () => { popup.current?.close(); }, []);
  useEffect(() => { if (session.status === "connected") { popup.current?.close(); popup.current = null; } }, [session.status]);

  async function run(action: "login" | "add") {
    mutation.current = true;
    const operation = ++revision.current;
    setPending(true); setError(""); setAdded(false);
    setSession(previous => ({...previous, access: undefined}));
    if (action === "login") {
      // Создаем окно в обработчике клика, чтобы браузер не блокировал его после HTTP-запроса.
      try { popup.current?.close(); popup.current = window.open("about:blank", "_blank", "popup,width=520,height=720"); if (popup.current) popup.current.opener = null; } catch { popup.current = null; }
    }
    try {
      const value = action === "login"
        ? await request("figma/session/login", {})
        : await request("figma/sources", {name,description,url,options});
      if (operation !== revision.current) return;
      if(action==="add"){
        if(!("source" in value) || !value.source?.id)throw new Error("Сервис не вернул добавленный макет");
        onSource?.(value.source);setAdded(true);return;
      }
      if (!("status" in value)) throw new Error("Сервис не вернул состояние Figma");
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
    <label>Название макета<input name="mockup-name" maxLength={100} value={name} onChange={event=>{setName(event.target.value);setAdded(false);}} disabled={disabled||pending}/></label>
    <label>Описание макета<textarea name="mockup-description" maxLength={2000} value={description} onChange={event=>{setDescription(event.target.value);setAdded(false);}} disabled={disabled||pending}/></label>
    <label>Ссылка на макет Figma<input type="url" value={url} disabled={disabled || pending} onChange={event => {setURL(event.target.value);setAdded(false);}} /></label>
    <fieldset disabled={disabled||pending}><legend>Какие данные получить</legend>
      {([["designContext","Контекст дизайна"],["screenshot","Скриншот"],["metadata","Метаданные элемента"],["variables","Переменные и стили"]] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={options[key]} onChange={event=>{setOptions(previous=>({...previous,[key]:event.target.checked}));setAdded(false);}}/>{label}</label>)}
    </fieldset>
    <button type="button" disabled={disabled || pending || !session.email || !url.trim() || !name.trim() || !description.trim() || !Object.values(options).some(Boolean)} onClick={() => void run("add")}>{pending ? "Подождите…" : "Добавить в контекст"}</button>
    {added && <p role="status">Макет добавлен в контекст. Данные будут получены при выполнении функции.</p>}
    {(error || session.error) && <p role="alert">{error || session.error}</p>}
  </details>;
}
