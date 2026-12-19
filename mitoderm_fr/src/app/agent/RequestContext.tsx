import { FileText as SectionIcon } from "lucide-react";
import project from "@app/config/project.json";
import {ChatSection} from "./ChatSection";
import { useEffect, useRef, useState } from "react";
import { PromptChips } from "./PromptChips";
import { contextRepository, pageContextRepository, type ContextRepository, type ContextSnapshot } from "./contextRepository";
import type { BuilderContext } from "../versioning/ComponentBuilder/context";
import type { SceneObjectReference } from '../scene-animation/objectSchema';
import type { SceneGenerationRequest } from '../scene-animation/sceneDocument';
import type { TranslationAgentContext } from "./translationContext";

export type AgentOpenContext = {
  warningDraft?: string;
  sceneObject?: SceneObjectReference;
  sceneGeneration?: SceneGenerationRequest;
  translation?: TranslationAgentContext;
 kind?: "page" | "component";
 entityId?: string;
 routeOwner?: {routeId:string};
  componentId?: string;
  version?: string;
  owner?: { sourceFile: string; blockKey: string; expectedVersion?: string };
  builder?: BuilderContext;
  index?: number;
  before?: string;
  after?: string;
};

export type RequestContextData = {
  sceneObject?: SceneObjectReference;
  sceneGeneration?: SceneGenerationRequest;
  translation?: TranslationAgentContext;
  preparedVersion?: {operationId:string;sourceVersion:string;status?:string};
 kind?: "page" | "component";
 entityId?: string;
 entityPath?: string | null;
 routeOwner?: {routeId:string};
  componentId: string | null;
  version: string | null;
  /** Путь относительно src/app/components; это путь в репозитории, не HTTP URL. */
  componentPath: string | null;
  guidelinePath: string;
  prompts: string[];
  owner?: { sourceFile: string; blockKey: string; expectedVersion?: string };
  placement?: BuilderContext | { index?: number; before?: string; after?: string };
};

/** Чистое преобразование события: хранение и загрузка контекста будут отдельным сервисом. */
export function createRequestContext(detail: AgentOpenContext): RequestContextData {
  if (detail.kind === "page") {
    const id=detail.entityId ?? "";
    const version=detail.version ?? null;
    return {kind:"page",entityId:id,entityPath: /^[A-Za-z][A-Za-z0-9_]*$/.test(id) && version && /^v[1-9]\d*$/.test(version) ? `${id}/${version}`:null,
      componentId:null,componentPath:null,version,guidelinePath:`${project.paths.pagesRoot}/${project.entityFiles.guidelines}`,prompts:[],...(detail.routeOwner?{routeOwner:detail.routeOwner}:{})};
  }
  const componentId = detail.componentId ?? null;
  const version = detail.version ?? null;
  // Не угадываем версию и не формируем путь из произвольных сегментов.
  const validPath = componentId && version && /^[A-Za-z0-9_]+$/.test(componentId) && /^v[1-9]\d*$/.test(version);
  const placement = detail.builder ?? (detail.index !== undefined || detail.before || detail.after
    ? { index: detail.index, before: detail.before, after: detail.after } : undefined);
  return {
    componentId, version, componentPath: validPath ? `${componentId}/${version}` : null,
    guidelinePath: `${project.paths.componentsRoot}/${project.entityFiles.guidelines}`, prompts: [],
    ...(placement ? { placement } : {}),
    ...(detail.owner ? { owner: detail.owner } : {}),
    ...(detail.sceneObject ? { sceneObject: detail.sceneObject } : {}),
    ...(detail.sceneGeneration ? { sceneGeneration: detail.sceneGeneration } : {}),
    ...(detail.translation ? { translation: detail.translation } : {}),
  };
}

export type ContextDraft = { source: RequestContextData; data: RequestContextData; ready: boolean };
export function RequestContext({ context, repository: suppliedRepository, onChange }: { context: RequestContextData; repository?: ContextRepository; onChange?: (draft: ContextDraft) => void }) {
  const repository = suppliedRepository ?? (context.kind === "page" ? pageContextRepository : contextRepository);
  const entityId = context.kind === "page" ? context.entityId : context.componentId;
  const [snapshot,setSnapshot]=useState<ContextSnapshot | null>(null);
  const [prompts,setPrompts]=useState<string[]>(context.prompts);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const operation=useRef<AbortController | null>(null);
  const available=!!((context.entityPath || context.componentPath) && entityId && context.version);
  useEffect(()=>{
    const controller=new AbortController(); operation.current=controller;
    setSnapshot(null);setPrompts(context.prompts);setError("");setSaving(false);
    setLoading(available);
    if(available) void repository.load(entityId!,context.version!,controller.signal).then(result=>{
      if(!controller.signal.aborted){setSnapshot(result);setPrompts(context.preparedVersion ? [...new Set([...result.context.prompts,...context.prompts])] : result.context.prompts);}
    }).catch(err=>{if(!controller.signal.aborted)setError(err instanceof Error ? err.message : String(err));})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[context,repository,available]);
  // Отправляем именно показанный список, включая ещё не сохранённые chips.
  useEffect(()=>{
    onChange?.({ source: context, data: { ...context, prompts }, ready: !available || (!!snapshot && !loading && !saving) });
  },[context,prompts,snapshot,loading,saving,available,onChange]);
  const dirty=!!snapshot && JSON.stringify(prompts)!==JSON.stringify(snapshot.context.prompts);
  async function save() {
    if(!snapshot || saving || !dirty)return;
    const controller=operation.current!;
    setSaving(true);setError("");
    try {
      const result=await repository.save(entityId!,context.version!,snapshot.revision,prompts,controller.signal);
      if(!controller.signal.aborted){setSnapshot(result);setPrompts(context.preparedVersion ? [...new Set([...result.context.prompts,...context.prompts])] : result.context.prompts);}
    }catch(err){if(!controller.signal.aborted)setError(err instanceof Error ? err.message : String(err));}
    finally{if(!controller.signal.aborted)setSaving(false);}
  }
  return <ChatSection icon={SectionIcon} order={3} title="Контекст запроса" className="agent-context">
    {available ? <>
      {loading && <p role="status">Загрузка промптов…</p>}
      <PromptChips key={`${context.componentId}/${context.version}`} prompts={prompts} onChange={setPrompts} disabled={loading || saving || !snapshot}/>
      <div className="agent-context-actions">
        <button type="button" disabled={!dirty || saving || loading} onClick={()=>void save()}>{saving ? "Сохранение…" : "Сохранить промпты"}</button>
      </div>
      {dirty && <p role="status">Есть несохранённые изменения</p>}
      {error && <p role="alert">{error}</p>}
    </> : <p>Промпты можно сохранить после выбора существующего компонента и версии.</p>}
    <pre aria-label="JSON контекста запроса">{JSON.stringify({ ...context, prompts }, null, 2)}</pre>
  </ChatSection>;
}
