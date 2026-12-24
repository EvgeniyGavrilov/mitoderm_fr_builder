import {useMemo,useState} from "react";
import {CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {contextPercent,contextTokens,tokens,type TokenUsage,type TraceAction,type UsageStep} from "./TokenUsage";

type ChartPoint = UsageStep & {index:number;freshInput:number;newTokens:number;context:number;percent:number|null};
type Props = {usage?:TokenUsage;steps:UsageStep[];actions:TraceAction[];disabled:boolean;onCompact:()=>void;onNewChat:()=>void};
const compactTokens = (value:number) => new Intl.NumberFormat("ru-RU",{notation:"compact",maximumFractionDigits:1}).format(value);
const bytes = (value?:number) => value===undefined?"размер не сообщён":value<1024?`${value} Б`:`${(value/1024).toLocaleString("ru-RU",{maximumFractionDigits:1})} КБ`;
const time = (value:string) => new Date(value).getTime();
const turnName = (id:string) => id.length>12?`${id.slice(0,8)}…`:id;

function UsageTooltip({active,payload}:any) {
 const point=payload?.[0]?.payload as ChartPoint|undefined;
 if(!active||!point)return null;
 return <div className="agent-usage-tooltip">
  <strong>Вызов {point.index}</strong>
  <span>Новые: {tokens(point.newTokens)}</span>
  <span>Вход: {tokens(point.usage.inputTokens)} · кэш {tokens(point.usage.cachedInputTokens)}</span>
  <span>Выход: {tokens(point.usage.outputTokens)} · reasoning {tokens(point.usage.reasoningOutputTokens)}</span>
  <span>Контекст: {tokens(point.context)}{point.percent!==null?` · ${point.percent}%`:""}</span>
  <small>Нажмите, чтобы открыть трассировку</small>
 </div>;
}

export function UsageStats({usage,steps,actions,disabled,onCompact,onNewChat}:Props) {
 const [selectedID,setSelectedID]=useState<string|null>(null);
 const points=useMemo<ChartPoint[]>(()=>steps.map((step,index)=>{
  const context=step.usage.inputTokens+step.usage.outputTokens;
  const window=step.modelContextWindow??usage?.modelContextWindow;
  const freshInput=Math.max(0,step.usage.inputTokens-step.usage.cachedInputTokens);
  return {...step,index:index+1,freshInput,newTokens:freshInput+step.usage.outputTokens,context,percent:window?Math.round(context/window*100):null};
 }),[steps,usage?.modelContextWindow]);
 const selected=points.find(point=>point.responseId===selectedID)??points[points.length-1];
 const expensive=points.reduce<ChartPoint|null>((best,point)=>!best||point.newTokens>best.newTokens?point:best,null);
 const current=contextTokens(usage),currentPercent=contextPercent(usage);
 const previous=selected?points.slice(0,selected.index-1).reverse().find(point=>point.turnId===selected.turnId):undefined;
 const growth=selected&&previous?selected.usage.inputTokens-previous.usage.inputTokens:null;
 const preceding=selected?actions.filter(action=>action.turnId===selected.turnId&&time(action.timestamp)<=time(selected.timestamp)&&(!previous||time(action.timestamp)>time(previous.timestamp))):[];
 const turnSteps=selected?points.filter(point=>point.turnId===selected.turnId):[];
 const turnTotal=turnSteps.reduce((sum,point)=>sum+point.usage.totalTokens,0);
 const trace=selected?[
  ...turnSteps.map(point=>({key:`model-${point.responseId}`,at:time(point.timestamp),kind:"model" as const,point})),
  ...actions.filter(action=>action.turnId===selected.turnId).map(action=>({key:`action-${action.itemId}`,at:time(action.timestamp),kind:"action" as const,action})),
 ].sort((a,b)=>a.at-b.at):[];
 const selectChart=(state:any)=>{const id=state?.activePayload?.[0]?.payload?.responseId;if(id)setSelectedID(id);};

 return <div className="agent-usage-stats" aria-label="Статистика вызовов модели">
  <section className="agent-context-pressure" data-level={currentPercent===null?"unknown":currentPercent>=85?"high":currentPercent>=70?"warning":"normal"}>
   <strong>Контекст: {current===null?"нет данных":tokens(current)}{usage?.modelContextWindow?` / ${tokens(usage.modelContextWindow)}`:""}</strong>
   {currentPercent!==null && <><progress aria-label="Заполнение контекста" max={100} value={Math.min(100,currentPercent)}/><span>{currentPercent}% · предупреждение с 70%, рекомендация сжать с 85%.</span></>}
   <div><button type="button" disabled={disabled||!usage} onClick={onCompact}>Сжать контекст</button><button type="button" disabled={disabled} onClick={onNewChat}>Новый чат</button></div>
  </section>
  {!points.length ? <p>Точки появятся после первого ответа модели в этой версии клиента. Каждая точка соответствует одному фактическому вызову Codex.</p> : <>
   <div className="agent-usage-summary">
    <span>Вызовов: <strong>{points.length}</strong></span>
    <button type="button" onClick={()=>expensive&&setSelectedID(expensive.responseId)}>Самый дорогой: <strong>шаг {expensive?.index} · {tokens(expensive?.newTokens??0)}</strong></button>
   </div>
   <div className="agent-usage-chart" aria-label="График стоимости и контекста по вызовам">
    <div className="agent-usage-legend"><span data-kind="new">Новые токены: вход без кэша + выход</span><span data-kind="context">Контекст после вызова</span></div>
    <ResponsiveContainer width="100%" height={220}>
     <LineChart data={points} margin={{top:8,right:12,bottom:4,left:0}} onClick={selectChart}>
      <CartesianGrid stroke="#3d3932" strokeDasharray="3 3"/>
      <XAxis dataKey="index" tick={{fill:"#c8c0b2",fontSize:10}} tickFormatter={value=>`№${value}`} allowDecimals={false}/>
      <YAxis tick={{fill:"#c8c0b2",fontSize:10}} tickFormatter={compactTokens} width={48}/>
      <Tooltip content={<UsageTooltip/>}/>
      <Line type="monotone" dataKey="newTokens" stroke="#e4bd72" dot={{r:3,fill:"#e4bd72"}} activeDot={{r:6}} isAnimationActive={false}/>
      <Line type="monotone" dataKey="context" stroke="#78a9d4" dot={{r:2,fill:"#78a9d4"}} activeDot={{r:5}} isAnimationActive={false}/>
     </LineChart>
    </ResponsiveContainer>
   </div>
   <div className="agent-usage-steps" aria-label="История вызовов">
    {points.map(point=><button type="button" key={point.responseId} aria-pressed={point.responseId===selected?.responseId} onClick={()=>setSelectedID(point.responseId)}>
     <span>Шаг {point.index} · {turnName(point.turnId)}</span><small>Новые {tokens(point.newTokens)} · контекст {tokens(point.context)}</small>
    </button>)}
   </div>
   {selected && <section className="agent-usage-trace" aria-label={`Трассировка вызова ${selected.index}`}>
    <h3>Вызов {selected.index} · запрос {turnName(selected.turnId)}</h3>
    <p>В этом запросе: {turnSteps.length} вызовов · {tokens(turnTotal)} токенов с учётом повторного кэшированного входа.</p>
    <dl>
     <div><dt>Некэшированный вход</dt><dd>{tokens(selected.freshInput)}</dd></div>
     <div><dt>Выход / reasoning</dt><dd>{tokens(selected.usage.outputTokens)} / {tokens(selected.usage.reasoningOutputTokens)}</dd></div>
     <div><dt>Контекст</dt><dd>{tokens(selected.context)}{selected.percent!==null?` · ${selected.percent}%`:""}</dd></div>
     {growth!==null && <div><dt>Изменение входа с прошлого вызова</dt><dd>{growth>0?"+":""}{tokens(growth)}</dd></div>}
    </dl>
    <h4>Действия перед этим вызовом</h4>
    {preceding.length ? <ul>{preceding.map(action=><li key={action.itemId}><strong>{action.title||action.type}</strong><span>{action.status} · {bytes(action.outputBytes)}{action.durationMs!==undefined?` · ${action.durationMs} мс`:""}</span></li>)}</ul> : <p>Между предыдущим вызовом модели и этим шагом действий не записано.</p>}
    <details open><summary>Вся цепочка запроса</summary>
     <ol>{trace.map(entry=>entry.kind==="model"?<li key={entry.key} data-selected={entry.point.responseId===selected.responseId}>Модель · шаг {entry.point.index} · вход {tokens(entry.point.usage.inputTokens)} · выход {tokens(entry.point.usage.outputTokens)}</li>:<li key={entry.key}><span>{entry.action.title||entry.action.type}</span><small>{entry.action.status} · {bytes(entry.action.outputBytes)}</small></li>)}</ol>
    </details>
   </section>}
  </>}
 </div>;
}
