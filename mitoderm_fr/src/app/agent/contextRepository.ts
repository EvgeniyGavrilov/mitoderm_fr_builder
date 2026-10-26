import { editorFetch } from "../auth/api";
import type { RequestContextData } from "./RequestContext";
export type ContextSnapshot = { context: RequestContextData; revision: string };
/** UI не зависит от fetch: можно подставить другой транспорт или тестовое хранилище. */
export interface ContextRepository {
 load(id: string, version: string, signal?: AbortSignal): Promise<ContextSnapshot>;
 save(id: string, version: string, revision: string, prompts: string[], signal?: AbortSignal): Promise<ContextSnapshot>;
}
async function request(id: string, version: string, signal?: AbortSignal, body?: unknown, kind: "component" | "page" = "component"): Promise<ContextSnapshot> {
 const query = new URLSearchParams({ [kind === "page" ? "entityId" : "componentId"]: id, version });
 const response = await editorFetch(`/ui-builder/${kind === "page" ? "pages" : "components"}/agent-context?${query}`, {
  method: body === undefined ? "GET" : "PUT", signal,
  ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
 });
 if (!response.ok) throw new Error(response.status === 409
  ? "Контекст изменён другим редактором. Загрузите актуальную версию перед сохранением."
  : (await response.text()) || "Не удалось загрузить или сохранить промпты");
 const data = await response.json();
 if (typeof data.revision !== "string" || (kind === "page" ? data.context?.entityId : data.context?.componentId) !== id || data.context?.version !== version
  || !Array.isArray(data.context?.prompts) || !data.context.prompts.every((prompt: unknown) => typeof prompt === "string")) {
  throw new Error("Сервис вернул некорректный контекст");
 }
 return data;
}
export const contextRepository: ContextRepository = {
 load: (id,version,signal) => request(id,version,signal),
 save: (id,version,revision,prompts,signal) => request(id,version,signal,{ expectedRevision: revision, prompts }),
};

export const pageContextRepository: ContextRepository = {
 load: (id,version,signal) => request(id,version,signal,undefined,"page"),
 save: (id,version,revision,prompts,signal) => request(id,version,signal,{expectedRevision:revision,prompts},"page"),
};
