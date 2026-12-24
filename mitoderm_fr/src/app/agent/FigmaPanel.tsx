import { Figma as SectionIcon } from "lucide-react";
import {Figma, Plus} from "lucide-react";
import {ChatSection} from "./ChatSection";
import type { FigmaSource, FigmaOptions } from "./figmaSources";
import { useEffect, useRef, useState } from "react";
import {SourceTokenInfo,sourceTokenLabel} from "./TokenUsage";

type Session = {status: string; email?: string; authUrl?: string; error?: string; access?: {url: string; accessible: boolean}};
type Request = (path: string, body?: unknown, signal?: AbortSignal) => Promise<Session | {source: FigmaSource} | {ok:boolean}>;
function safeLogin(value?: string) {
  try { const url = new URL(value ?? ""); return url.protocol === "https:" && ["figma.com", "www.figma.com"].includes(url.host) && !url.username && !url.password ? url.href : null; }
  catch { return null; }
}

// Небольшой UI общего HTTP-контракта: способ авторизации выбирается на сервере.
export function FigmaPanel({request, disabled, onSource, sources=[], onUpdate, onDelete}: {request: Request; disabled: boolean; sources?: FigmaSource[]; onSource?: (source:FigmaSource)=>void; onUpdate?: (source:FigmaSource)=>void; onDelete?: (id:string)=>void}) {
  const [formOpen,setFormOpen]=useState(false);
  const [selectedID,setSelectedID]=useState<string|null>(null);
  const [confirmDelete,setConfirmDelete]=useState(false);
  function selectSource(source?:FigmaSource){
    setFormOpen(true);
    setSelectedID(source?.id??null);setName(source?.name??"");setDescription(source?.description??"");setURL(source?.url??"");
    setOptions(source?.options??{designContext:true,screenshot:true,metadata:false,variables:false});setConfirmDelete(false);setError("");setAdded(false);
  }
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

  async function run(action: "login" | "add" | "update" | "delete") {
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
        : action === "delete" ? await request("figma/sources/delete",{id:selectedID})
        : await request(action==="update"?"figma/sources/update":"figma/sources", {name,description,url,options,...(action==="update"?{id:selectedID}:{})});
      if (operation !== revision.current) return;
      if(action==="delete"){
        if (!("ok" in value) || !value.ok) throw new Error("Сервис не подтвердил удаление");
        onDelete?.(selectedID!);selectSource();setFormOpen(false);return;
      }
      if(action==="add" || action==="update"){
        if(!("source" in value) || !value.source?.id)throw new Error("Сервис не вернул добавленный макет");
        if(action==="update")onUpdate?.(value.source);else onSource?.(value.source);
        setSelectedID(value.source.id);setAdded(true);return;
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
  return <ChatSection icon={SectionIcon} order={0} title="Figma" className="agent-figma-panel">
    <p>Вход использует текущий аккаунт Figma в браузере. Сначала войдите в OpenAI в чате.</p>
    {session.email && <p>Аккаунт Figma: <strong>{session.email}</strong></p>}
    <button type="button" disabled={disabled || pending || session.status === "connecting"} onClick={() => void run("login")}>Войти в Figma</button>
    {session.status === "connecting" && <p role="status">Завершите вход в Figma. Аккаунт появится автоматически.</p>}
    {loginURL && <a href={loginURL} target="_blank" rel="noopener noreferrer">Открыть вход в Figma</a>}
    <div className="agent-account-grid agent-figma-source-grid" role="group" aria-label="Сохранённые макеты Figma">
      {sources.map(source=><button type="button" key={source.id} className="agent-account-tile" aria-label={`Макет: ${source.name}`} title={source.name} aria-pressed={formOpen && selectedID===source.id} disabled={pending} onClick={()=>selectSource(source)}><Figma size={24}/><span className="agent-figma-source-name">{source.name}<small className="agent-source-token-badge">{sourceTokenLabel(source.tokenEstimate)}</small></span></button>)}
      <button type="button" className="agent-account-tile" aria-label="Новый макет Figma" aria-pressed={formOpen && selectedID===null} disabled={disabled||pending} onClick={()=>selectSource()}><Plus size={22}/></button>
    </div>
    {formOpen && <div className="agent-figma-source-form">
    {selectedID && <p>Источник: <code>{selectedID}</code></p>}
    {selectedID && <SourceTokenInfo estimate={sources.find(source=>source.id===selectedID)?.tokenEstimate}/>}
    <label>Название макета<input name="mockup-name" maxLength={100} value={name} onChange={event=>{setName(event.target.value);setAdded(false);}} disabled={disabled||pending}/></label>
    <label>Описание макета<textarea name="mockup-description" maxLength={2000} value={description} onChange={event=>{setDescription(event.target.value);setAdded(false);}} disabled={disabled||pending}/></label>
    <label>Ссылка на макет Figma<input type="url" value={url} disabled={disabled || pending} onChange={event => {setURL(event.target.value);setAdded(false);}} /></label>
    <fieldset disabled={disabled||pending}><legend>Какие данные получить</legend>
      {([["designContext","Контекст дизайна"],["screenshot","Скриншот"],["metadata","Метаданные элемента"],["variables","Переменные и стили"]] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={options[key]} onChange={event=>{setOptions(previous=>({...previous,[key]:event.target.checked}));setAdded(false);}}/>{label}</label>)}
    </fieldset>
    <button type="button" disabled={disabled || pending || !session.email || !url.trim() || !name.trim() || !description.trim() || !Object.values(options).some(Boolean)} onClick={() => void run(selectedID?"update":"add")}>{pending ? "Подождите…" : selectedID?"Сохранить макет":"Добавить в контекст"}</button>
    {selectedID && <>
      <button type="button" disabled={disabled||pending} onClick={()=>{const source=sources.find(item=>item.id===selectedID);if(source)onSource?.(source);}}>Вставить в сообщение</button>
      <button type="button" disabled={disabled||pending} onClick={()=>setConfirmDelete(true)}>Удалить макет</button>
      {confirmDelete && <div role="group" aria-label="Подтверждение удаления макета"><p>Удалить сохранённый источник? Его chips в сообщении станут недоступны.</p><button type="button" disabled={disabled||pending} onClick={()=>void run("delete")}>Подтвердить удаление</button><button type="button" disabled={pending} onClick={()=>setConfirmDelete(false)}>Отмена</button></div>}
    </>}

    {added && <p role="status">Макет и оценка токенов сохранены. Запросы используют сохранённый снимок. Чтобы получить изменения из Figma, нажмите «Сохранить макет».</p>}
    </div>}
    {(error || session.error) && <p role="alert">{error || session.error}</p>}
  </ChatSection>;
}
