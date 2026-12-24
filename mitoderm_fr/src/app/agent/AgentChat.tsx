import { resumePreparedContext } from "./preparedContext";
import { AgentContextWorkspace } from "./AgentContextWorkspace";
import { FigmaMakeTransferHost } from "./FigmaMakeTransferHost";
import { useNextVersion } from "./useNextVersion";
import { reloadRouteAssignments } from "@app/routing/assignments";
import { placementScope } from "@app/versioning/ComponentPlacement";
import { setComponentVersion } from "@app/versioning/versions";
import { copyVersionAction } from "./versionAction";
import {ChatSection,ChatSections,ChatSectionNavigation} from "./ChatSection";
import type { FigmaSource } from "./figmaSources";
import { MessageEditor, expandMessageKeys, missingSourceKeys, type Suggestion } from "./MessageEditor";
import {openImage} from "./openImage";
import {ImagesPanel,type ImageSource} from "./ImagesPanel";
import {saveImageFile} from "./imageUpload";
import { FigmaPanel } from "./FigmaPanel";
import { RequestContext, createRequestContext, type AgentOpenContext, type RequestContextData, type ContextDraft } from "./RequestContext";
import { buildComponentPrompt } from "../versioning/ComponentBuilder/context";
import { AccountControls, type CodexAccount, type CodexLogin, type SavedCodexAccount } from "./AccountControls";
import { SCENE_3D_CHIP, SCENE_3D_INSTRUCTIONS, EMPTY_SCROLL_SCENE_CHIP, EMPTY_SCROLL_SCENE_INSTRUCTIONS } from "./sceneContext";
import { translationPrompt } from "./translationContext";
import { AUTH_LOST_EVENT } from "@app/auth/api";
import { editorFetch } from "@app/auth/api";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Send, Square, X, Activity, MessageSquare, List } from "lucide-react";
import "./AgentChat.css";
import { ChatList } from "./ChatList";
import { ChatTokenUsage, sourceTokenLabel, type ChatSummary, type TokenUsage, type UsageStep, type TraceAction } from "./TokenUsage";
import { UsageStats } from "./UsageStats";

type Approval = { id: string; method: string; details: unknown };
export type AgentState = {
  chats?: ChatSummary[];
  usage?: TokenUsage;
  usageHistory?: UsageStep[];
  traceActions?: TraceAction[];
  context?: RequestContextData | null;
  preparedVersion?: AgentState["publishedVersion"];
  publishedVersion?: { kind?: "page" | "component"; entityId?: string; routeOwner?: {routeId:string}; placement?: { sourceFile: string; blockKey: string }; operationId: string; componentId: string; version: string; context: RequestContextData };
  accounts?: SavedCodexAccount[];
  activeAccountId?: string;
  pendingLogin?: CodexLogin | null;
  addingAccount?: boolean;
  account?: CodexAccount | null; login?: CodexLogin | null;
  threadId: string; connected: boolean; busy: boolean; error?: string;
  messages: { id: string; role: string; text: string }[];
  activities: string[]; approvals: Approval[];
};
const initial: AgentState = { threadId: "", connected: false, busy: false, messages: [], activities: [], approvals: [] };
class AgentHTTPError extends Error {
  constructor(public status:number,message:string) { super(message); }
}
export async function agentRequest(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await editorFetch(`/ui-builder/agent/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body), signal,
  });
  if (!response.ok) throw new AgentHTTPError(response.status,(await response.text()) || `HTTP ${response.status}`);
  return response.json();
}

/** Local developer tools: never mounted in the production build. */
export function AgentChat() {
  const copyOperation = useRef<string | null>(null);
  const openedContext = useRef<string | null>(null);
  const awaitingPublication = useRef<string | null>(null);
  const copyVersionLabel = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [chatTab,setChatTab]=useState<"chat"|"chats"|"stats">("chat");
  const [chatActivation, setChatActivation] = useState(0);
  const [state, setState] = useState<AgentState>(initial);
  const latestPrepared = useRef<RequestContextData | null>(null);
  latestPrepared.current = state.preparedVersion?.context ?? null;
  const imageCatalogRevision=useRef(0);
  const [imageSources,setImageSources]=useState<ImageSource[]>([]);
  const [uploadingImages,setUploadingImages]=useState(false);
  const [imageDropActive,setImageDropActive]=useState(false);
  const imageDragDepth=useRef(0);
  const [figmaSources,setFigmaSources]=useState<FigmaSource[]>([]);
  const [draft, setDraft] = useState("");
  const [contextDraft, setContextDraft] = useState<ContextDraft | null>(null);
  const [context, setContext] = useState<RequestContextData | null>(null);
  const activeChatKey = `${state.activeAccountId ?? "default"}/${state.threadId}`;
  const previousChatKey = useRef<string | null>(null);
  const localDrafts = useRef(new Map<string,{text:string;context:RequestContextData|null}>());
  useEffect(() => {
    if (!state.threadId || previousChatKey.current === activeChatKey) return;
    const previous = previousChatKey.current;
    previousChatKey.current = activeChatKey;
    if (previous) localDrafts.current.set(previous,{text:draft,context});
    const saved = localDrafts.current.get(activeChatKey);
    if (previous || (!context && !draft)) {
      setDraft(saved?.text ?? "");
      setContext(saved?.context ?? state.preparedVersion?.context ?? state.context ?? null);
      setContextDraft(null);
    }
    copyOperation.current=null; openedContext.current=null; awaitingPublication.current=null; copyVersionLabel.current=null;
    follow.current=true;
    setChatTab("chat");
  },[activeChatKey,state.threadId]);
  const [preparingMessage,setPreparingMessage]=useState(false);
  const [pending, setPending] = useState(false);
  const { version: nextVersion, error: nextVersionError } = useNextVersion(context, open, pending);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [connectionError,setConnectionError]=useState("");
  const busyRequest = useRef(false);
  const transcript = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  // Ответ старого polling не должен вернуть аккаунт после logout.
  const revision = useRef(0);

  // Принятие запроса не означает готовность версии: ждём подтверждения публикации Go.
  useEffect(() => {
    const published = state.publishedVersion;
    if (!published || published.operationId !== awaitingPublication.current) return;
    awaitingPublication.current = null;
    setContext(published.context);
    if(published.kind==="page") {
      void reloadRouteAssignments().catch(cause=>setError(cause instanceof Error?cause.message:String(cause)));
    } else setComponentVersion(placementScope(published.componentId, published.placement), published.placement ? null : published.version);
  }, [state.publishedVersion]);

  useEffect(() => {
    const resumed = resumePreparedContext(context, state.preparedVersion?.context);
    if (resumed !== context && resumed?.preparedVersion?.operationId !== context?.preparedVersion?.operationId) {
      awaitingPublication.current = resumed?.preparedVersion?.operationId ?? null;
      setContext(resumed);
    }
  }, [context, state.preparedVersion]);

  useEffect(() => {
    const clear = () => { revision.current++; localDrafts.current.clear(); previousChatKey.current=null; setState(initial); setFigmaSources([]); setImageSources([]); setUploadingImages(false); setImageDropActive(false); imageDragDepth.current=0; setDraft(""); setContext(null); setChatTab("chat"); setOpen(false); };
    window.addEventListener(AUTH_LOST_EVENT, clear);
    return () => window.removeEventListener(AUTH_LOST_EVENT, clear);
  }, []);

  useEffect(() => {
    const show = (event: Event) => {
      const detail = (event as CustomEvent<AgentOpenContext>).detail;
      if (detail?.warningDraft) {
        setOpen(true);
        setChatActivation(value => value + 1);
        setDraft(previous => previous ? `${previous}\n\n${detail.warningDraft}` : detail.warningDraft!);
        return;
      }
      copyOperation.current = null;
      copyVersionLabel.current = null;
      setOpen(true);
      const nextContext = resumePreparedContext(detail ? createRequestContext(detail) : null, latestPrepared.current);
      awaitingPublication.current = nextContext?.preparedVersion?.operationId ?? null;
      const contextKey = JSON.stringify(nextContext);
      setContext(nextContext);
      // Базовые сведения отправляются в JSON. Черновик относится только к выбранному контексту.
      if (detail?.builder) {
        setDraft(buildComponentPrompt(detail.builder));
      } else if (detail?.translation) {
        setDraft(translationPrompt(detail.translation));
      } else if (detail?.sceneGeneration) {
        setDraft(`[${SCENE_3D_CHIP.id}] Требования к сцене: `);
      } else if (detail?.sceneObject) {
        setDraft('Измени выбранный 3D-объект из sceneObject. Сначала прочитай src/app/scene-animation/OBJECT_STANDARD.md. Сохрани стабильный objectId и существующие анимации. Требуемые изменения: ');
      } else if (openedContext.current !== contextKey) {
        setDraft("");
      }
      openedContext.current = contextKey;
    };
    window.addEventListener("mitoderm-agent-open", show);
    return () => window.removeEventListener("mitoderm-agent-open", show);
  }, []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        if (busyRequest.current) return false;
        const expected = revision.current;
        const next = await agentRequest("state", undefined, controller.signal);
        if (!controller.signal.aborted && expected === revision.current) { setState(next); setOffline(false); setConnectionError(""); }
      } catch (cause) { if (!controller.signal.aborted) {
        setOffline(true);
        setConnectionError(cause instanceof AgentHTTPError ? `Не удалось получить состояние чата (HTTP ${cause.status}): ${cause.message}` : "Нет соединения с Go API. Проверьте запуск make -C mitoderm_fr_sr dev.");
      } }
      finally { if (!controller.signal.aborted) timer = setTimeout(poll, 700); }
    };
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [open]);

  useEffect(() => {
    const node = transcript.current;
    if (node && follow.current) node.scrollTop = node.scrollHeight;
  }, [state.messages, open]);

  const run = async (path: string, body: unknown = {}) => {
    if (busyRequest.current) return false;
    busyRequest.current = true;
    const operation = ++revision.current;
    setPending(true); setPreparingMessage(path === "message"); setError("");
    try {
      const result = await agentRequest(path, body);
      if (operation !== revision.current) return false;
      if (path === "message") {
        if (result.context) {
          awaitingPublication.current = result.context.preparedVersion?.operationId ?? copyOperation.current ?? awaitingPublication.current;
          // Меняем цель чата сразу, но сцену/назначение — только после публикации.
          setContext(result.context);
        } else if (context?.sceneGeneration) {
          setContext(current => {
            if (current !== context) return current;
            const { sceneGeneration: _sent, ...remaining } = current;
            return remaining;
          });
        }
        copyOperation.current = null;
      copyVersionLabel.current = null;
      }
      if (path === "accounts/activate") {setFigmaSources([]);setImageSources([]);}
      if (path === "message" || path === "logout" || path === "accounts/activate") setDraft("");
      const next = await agentRequest("state");
      if (operation === revision.current) setState(next);
      return operation === revision.current;
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); return false; }
    finally { busyRequest.current = false; setPending(false); setPreparingMessage(false); }
  };

  // Тот же текст сохраняет ID при переупорядочивании и добавлении prompts.
  const promptIds = useRef(new Map<string, string>());
  const textSuggestions = useMemo<Suggestion[]>(() => {
    const prompts = contextDraft?.source === context ? contextDraft.data.prompts : [];
    return prompts.map(label => {
      let id = promptIds.current.get(label);
      if (!id) { id = `text_${crypto.randomUUID()}`; promptIds.current.set(label,id); }
      return { id, label };
    });
  }, [contextDraft, context]);
  const suggestions=useMemo<Suggestion[]>(()=>[...(context?.sceneGeneration ? [SCENE_3D_CHIP] : []),...(context?.componentId && context.version ? [EMPTY_SCROLL_SCENE_CHIP] : []),...textSuggestions,...(!context?.preparedVersion && (context?.componentId || context?.entityId) && context?.version && (copyVersionLabel.current ?? nextVersion) ? [{id:"copy_version",label:`${copyVersionLabel.current ?? nextVersion}`}] : []),...figmaSources.map(source=>({id:source.id,label:source.name+(source.tokenEstimate?` · ${sourceTokenLabel(source.tokenEstimate)}`:""),url:source.url})),...imageSources.map(source=>({id:source.id,label:source.name+(source.tokenEstimate?` · ${sourceTokenLabel(source.tokenEstimate)}`:"")}))],[textSuggestions,figmaSources,imageSources,context,nextVersion]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    void agentRequest("figma/sources",undefined,controller.signal).then(value=>{
      if(!controller.signal.aborted && Array.isArray(value.sources))setFigmaSources(value.sources);
    }).catch(()=>{/* Каталог недоступен: повторно загрузится при открытии чата. */});
    const imageRevision=imageCatalogRevision.current;
    void agentRequest("images",undefined,controller.signal).then(value=>{
      if(!controller.signal.aborted && imageRevision===imageCatalogRevision.current && Array.isArray(value.sources))setImageSources(value.sources);
    }).catch(()=>{/* Повторная загрузка при открытии виджета. */});
    return()=>controller.abort();
  },[open,state.account?.email,state.activeAccountId]);
  function addFigmaSource(source:FigmaSource){
    setFigmaSources(previous=>[...previous.filter(item=>item.id!==source.id),source]);
    setDraft(previous=>`${previous}${previous && !/\s$/.test(previous)?" ":""}[${source.id}]`);
  }
  async function addImageFiles(files:File[]){
    if(!files.length || uploadingImages)return;
    if(pending||offline||state.busy||state.addingAccount||!state.connected){setError("Сейчас нельзя добавить изображение. Проверьте подключение и дождитесь завершения текущей операции.");return;}
    const operation=revision.current;
    imageCatalogRevision.current++;
    setUploadingImages(true);setError("");
    const added=new Map<string,ImageSource>(),failures:string[]=[];
    try{
      for(const file of files){
        try{
          const source=await saveImageFile(file,agentRequest);
          if(operation!==revision.current)return;
          added.set(source.id,source);
        }catch(cause){
          if(operation!==revision.current)return;
          failures.push(`${file.name}: ${cause instanceof Error?cause.message:String(cause)}`);
        }
      }
      const sources=[...added.values()];
      if(sources.length){
        const ids=new Set(sources.map(source=>source.id));
        setImageSources(previous=>[...previous.filter(source=>!ids.has(source.id)),...sources]);
        setDraft(previous=>sources.reduce((value,source)=>`${value}${value && !/\s$/.test(value)?" ":""}[${source.id}]`,previous));
      }
      if(failures.length)setError(failures.join(" "));
    }finally{if(operation===revision.current)setUploadingImages(false);}
  }
  function submitDraft() {
    try {
      const sceneSuggestions = context?.sceneGeneration ? [{ id: SCENE_3D_CHIP.id, label: SCENE_3D_INSTRUCTIONS }] : [];
      const templateSuggestions = context?.componentId && context.version ? [{ id: EMPTY_SCROLL_SCENE_CHIP.id, label: EMPTY_SCROLL_SCENE_INSTRUCTIONS }] : [];
      const text = expandMessageKeys(draft, [...textSuggestions, ...sceneSuggestions, ...templateSuggestions]);
      if (text.includes("[copy_version]") && !copyOperation.current) {
        copyOperation.current = crypto.randomUUID();
        copyVersionLabel.current = nextVersion;
      }
      const versionAction = copyVersionAction(text, context, copyOperation.current ?? "");
      void run("message", {threadId:state.threadId,text, ...(context ? {context: contextDraft!.data} : {}), ...(versionAction ? {versionAction} : {})});
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }
  const invalidSource = missingSourceKeys(draft,suggestions).size > 0;
  const contextReady = !context || (contextDraft?.source === context && contextDraft.ready);
  const imageControlsDisabled=pending||uploadingImages||offline||state.busy||!!state.addingAccount||!state.connected;
  if (!open) return <button className="agent-launch" aria-label="Открыть чат Codex" onClick={() => setOpen(true)}><Bot size={20} /> Codex</button>;
  return <ChatSections initialSection="Чат" activateChat={chatActivation}><aside className="agent-chat" aria-label="Чат Codex" dir="ltr" data-translation-context={context?.translation ? "true" : undefined}>
    <header><strong><Bot size={19} /> Codex · frontend</strong><button aria-label="Закрыть чат Codex" onClick={() => setOpen(false)}><X size={18} /></button></header>
    {context?.preparedVersion && <p role="status" className="agent-note">Черновик {context.version}: следующие сообщения дополняют эту версию.</p>}
    {offline && <p role="alert">{connectionError}</p>}
    {nextVersionError && !nextVersion && <p role="status">Не удалось загрузить chip новой версии: {nextVersionError}</p>}
    {(error || state.error) && <p role="alert" className="agent-error">{error || state.error}</p>}
    <div className="agent-chat-sections" role="region" aria-label="Разделы чата">
      <FigmaPanel key={state.activeAccountId ?? "default"} sources={figmaSources} onUpdate={source=>setFigmaSources(previous=>previous.map(item=>item.id===source.id?source:item))} onDelete={id=>setFigmaSources(previous=>previous.filter(item=>item.id!==id))} onSource={addFigmaSource} request={agentRequest} disabled={pending || uploadingImages || offline || state.busy || state.addingAccount || !state.connected} />
      <ImagesPanel key={`images-${state.activeAccountId??"default"}`} sources={imageSources} request={agentRequest} disabled={imageControlsDisabled} onSource={source=>{imageCatalogRevision.current++;setImageSources(previous=>[...previous.filter(item=>item.id!==source.id),source]);setDraft(previous=>`${previous}${previous && !/\s$/.test(previous)?" ":""}[${source.id}]`);}} onUpdate={source=>{imageCatalogRevision.current++;setImageSources(previous=>previous.map(item=>item.id===source.id?source:item));}} onDelete={id=>{imageCatalogRevision.current++;setImageSources(previous=>previous.filter(item=>item.id!==id));}}/>
      <AccountControls accounts={state.accounts} activeAccountId={state.activeAccountId} pendingLogin={state.pendingLogin} addingAccount={state.addingAccount} account={state.account} login={state.login} disabled={pending || uploadingImages || offline || state.busy} run={run} />
      {context && <RequestContext context={context} onChange={setContextDraft} />}
      {context && <AgentContextWorkspace context={context} />}
      <FigmaMakeTransferHost />
      {state.activities.length > 0 && <ChatSection icon={Activity} order={5} sectionKey="activities" title={`Ход работы (${state.activities.length})`}><pre>{state.activities.join("\n")}</pre></ChatSection>}
      <ChatSection icon={MessageSquare} order={6} title="Чат" className="agent-history-section" headerContent={<nav className="agent-section-panel-tabs" aria-label="Разделы панели чата">
        <button type="button" aria-label="Открытый чат" title="Открытый чат" aria-pressed={chatTab==="chat"} onClick={()=>setChatTab("chat")}><MessageSquare size={16}/></button>
        <button type="button" aria-label="Список чатов" title="Список чатов" aria-pressed={chatTab==="chats"} onClick={()=>setChatTab("chats")}><List size={16}/></button>
        <button type="button" aria-label="Статистика токенов" title="Статистика токенов" aria-pressed={chatTab==="stats"} onClick={()=>setChatTab("stats")}><Activity size={16}/></button>
      </nav>}>
        {chatTab==="chats" && <div className="agent-chat-tab-content"><ChatList chats={state.chats??[]} active={state.threadId} disabled={pending||uploadingImages||offline||state.busy||!!state.addingAccount||!state.connected} run={run}/></div>}
        {chatTab==="stats" && <UsageStats usage={state.usage} steps={state.usageHistory??[]} actions={state.traceActions??[]} disabled={pending||uploadingImages||offline||state.busy||!!state.addingAccount||!state.connected} onCompact={()=>void run("chats/compact",{threadId:state.threadId})} onNewChat={()=>void run("chats/create",{})}/>}
        {chatTab==="chat" && <div className="agent-open-chat">
        <div ref={transcript} className="agent-transcript" role="log" aria-label="Сообщения Codex" onScroll={() => {
          const node = transcript.current!; follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60;
        }}>
          {state.messages.map(message => <article key={message.id} className={`agent-message agent-message--${message.role}`}><strong>{message.role === "user" ? "Вы" : "Codex"}</strong><div dir="auto">{message.text}</div></article>)}
          {state.busy && <p role="status">Codex работает…</p>}
        </div>
        {state.approvals.map(approval => <section className="agent-approval" key={approval.id} aria-label="Запрос разрешения"><strong>Codex запрашивает разрешение</strong><pre>{JSON.stringify(approval.details, null, 2)}</pre><button disabled={pending} onClick={() => void run("approval", { id: approval.id, decision: "accept" })}>Разрешить один раз</button><button disabled={pending} onClick={() => void run("approval", { id: approval.id, decision: "decline" })}>Отклонить</button></section>)}
        <form className="agent-composer" aria-busy={uploadingImages} data-image-drop={imageDropActive||undefined}
          onDragEnter={event=>{if(!event.dataTransfer.types.includes("Files"))return;event.preventDefault();imageDragDepth.current++;setImageDropActive(!imageControlsDisabled);}}
          onDragOver={event=>{if(!event.dataTransfer.types.includes("Files"))return;event.preventDefault();event.dataTransfer.dropEffect=imageControlsDisabled?"none":"copy";}}
          onDragLeave={event=>{if(!event.dataTransfer.types.includes("Files"))return;imageDragDepth.current=Math.max(0,imageDragDepth.current-1);if(!imageDragDepth.current)setImageDropActive(false);}}
          onDrop={event=>{if(!event.dataTransfer.types.includes("Files"))return;event.preventDefault();imageDragDepth.current=0;setImageDropActive(false);if(imageControlsDisabled){setError("Сейчас нельзя добавить изображение. Проверьте подключение и дождитесь завершения текущей операции.");return;}void addImageFiles(Array.from(event.dataTransfer.files));}}
          onSubmit={event => { event.preventDefault(); if (draft.trim() && state.connected && !state.busy && contextReady && !invalidSource && !pending && !uploadingImages && !offline) submitDraft(); }}>
          <MessageEditor onOpenImage={id=>void openImage(id)} value={draft} onChange={setDraft} suggestions={suggestions} disabled={pending||uploadingImages} />
          <ChatTokenUsage usage={state.usage}/>
          <p className="agent-image-drop-hint">{imageDropActive?"Отпустите изображения или видео, чтобы сохранить их и добавить в сообщение.":"Перетащите PNG, JPEG, WebP, MP4 или WebM в поле сообщения — файлы сохранятся в «Изображениях»."}</p>
          {uploadingImages && <p role="status">Сохраняем файлы в «Изображениях»…</p>}
          {invalidSource && <p role="alert">Источник контекста удалён или недоступен. Удалите красный chip или замените его.</p>}
          {preparingMessage && <p role="status">Подготавливаем контекст и отправляем запрос агенту…</p>}
          <footer><span>{state.connected ? "Подключён" : "Не подключён"}</span>{state.busy ? <button type="button" disabled={pending} onClick={() => void run("interrupt")}><Square size={14} />Остановить</button> : <button type="submit" disabled={!draft.trim() || !state.connected || offline || pending || uploadingImages || !contextReady || invalidSource}><Send size={15} />Отправить</button>}</footer>
        </form>
        </div>}
      </ChatSection>
    </div>
    <ChatSectionNavigation />
  </aside></ChatSections>;
}
