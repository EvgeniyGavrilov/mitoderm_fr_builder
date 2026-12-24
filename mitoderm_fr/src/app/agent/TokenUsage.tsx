export type TokenBreakdown = {
 inputTokens:number;cachedInputTokens:number;cacheWriteInputTokens?:number;
 outputTokens:number;reasoningOutputTokens:number;totalTokens:number;
};
export type TokenUsage = {total:TokenBreakdown;last:TokenBreakdown;modelContextWindow?:number|null};
export type UsageStep = {responseId:string;turnId:string;timestamp:string;usage:TokenBreakdown;modelContextWindow?:number|null};
export type TraceAction = {itemId:string;turnId:string;timestamp:string;type:string;title:string;status:string;outputBytes?:number;durationMs?:number};
export type SourceEstimate = {tokens:number;textTokens:number;imageTokens:number;approximate:boolean;incomplete:boolean;method:string;calculatedAt:string;preparationTokens:number};
export type ChatSummary = {id:string;title:string;updatedAt:string;usage?:TokenUsage;contextTokens:number|null;remoteMissing?:boolean};

export const tokens = (value:number) => value.toLocaleString("ru-RU");
export const contextTokens = (usage?:TokenUsage) => usage ? usage.last.inputTokens+usage.last.outputTokens : null;
export const contextPercent = (usage?:TokenUsage) => {
 const context=contextTokens(usage);
 return context===null || !usage?.modelContextWindow ? null : Math.round(context/usage.modelContextWindow*100);
};
export const sourceTokenLabel = (estimate?:SourceEstimate) => estimate ? `≈${tokens(estimate.tokens)}${estimate.incomplete?"+":""} ток.` : "токены: ?";

export function SourceTokenInfo({estimate}:{estimate?:SourceEstimate}) {
 return <div className="agent-source-usage">
  <p>В контексте: <strong>{sourceTokenLabel(estimate)}</strong></p>
  {estimate ? <><p>Получение и подсчёт: {tokens(estimate.preparationTokens)} токенов модели. Оценка сохранена на сервере.</p>
   <small>Текст — приблизительно. Изображения — справочная оценка GPT-5.4 high; модель Codex и режим auto могут дать другое число. {estimate.incomplete && "Часть содержимого не оценена."}</small>
   <p>Рассчитано: {new Date(estimate.calculatedAt).toLocaleString("ru-RU")}</p></> : <p>Оценка появится после получения источника.</p>}
 </div>;
}

export function ChatTokenUsage({usage}:{usage?:TokenUsage}) {
 const context=contextTokens(usage), percent=contextPercent(usage);
 return <div className="agent-token-usage" aria-label="Токены чата" data-context-level={percent===null?undefined:percent>=85?"high":percent>=70?"warning":"normal"}>
  <p>Потрачено в чате: <strong>{usage?tokens(usage.total.totalTokens):"нет данных"}</strong></p>
  <p>Текущий контекст: <strong>{context===null?"нет данных":`${tokens(context)}${usage?.modelContextWindow?` / ${tokens(usage.modelContextWindow)} · ${percent}%`:""}`}</strong></p>
  {usage && <details><summary>Последний вызов и состав расхода</summary>
   <small>Последний вход {tokens(usage.last.inputTokens)} · из него кэш {tokens(usage.last.cachedInputTokens)} · выход {tokens(usage.last.outputTokens)} · reasoning {tokens(usage.last.reasoningOutputTokens)}.</small>
   <small>Весь вход {tokens(usage.total.inputTokens)} · из него кэш {tokens(usage.total.cachedInputTokens)} · выход {tokens(usage.total.outputTokens)}. Кэш входит во вход, reasoning — в выход.</small>
   {percent!==null && percent>=70 && <small>Контекст заполнен на {percent}%. На вкладке статистики можно найти крупные шаги и запустить сжатие.</small>}
  </details>}
 </div>;
}
