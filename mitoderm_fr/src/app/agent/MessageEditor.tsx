import {useMemo} from "react";
import { KeyEditor, type Suggestion } from "./KeyEditor";
export type { Suggestion } from "./KeyEditor";

/** Адаптер сообщения связывает chips с источниками; KeyEditor не знает об API Figma. */
export function MessageEditor({value,onChange,suggestions,disabled,onOpenImage}:{onOpenImage?:(id:string)=>void;value:string;onChange:(value:string)=>void;suggestions:readonly Suggestion[];disabled:boolean}) {
 const missing=useMemo(()=>missingSourceKeys(value,suggestions),[value,suggestions]);
 const available=useMemo(()=>[...suggestions,...[...missing].map(id=>({id,label:id}))],[suggestions,missing]);
 function openKey(id:string):boolean {
  const source=suggestions.find(item=>item.id===id);
  if(source && id.startsWith("image_") && onOpenImage){onOpenImage(id);return true;}
  if(!id.startsWith("figma_") || !source?.url)return false;
  try {
   const url=new URL(source.url);
   if(url.protocol!=="https:" || !["figma.com","www.figma.com"].includes(url.hostname) || url.username || url.password)return false;
   window.open(url.href,"_blank","noopener,noreferrer");
   return true;
  } catch { return false; }
 }
 return <KeyEditor onOpenKey={openKey} invalidKeys={missing} hiddenSuggestions={missing} value={value} onChange={onChange} suggestions={available} disabled={disabled}
  label="Запрос Codex" placeholder="Опишите изменение или вставьте chip контекста…" className="agent-message-editor" maxLength={12000}/>;
}

// Пока подключены только текстовые chips. Сетевые функции здесь никогда не исполняются.
export function expandMessageKeys(value:string,suggestions:readonly Suggestion[]):string {
 const texts=new Map(suggestions.map(item=>[item.id,item.label]));
 return value.replace(/\[([^\[\]\r\n]+)\]/g,(raw,id:string)=>texts.get(id)??raw);
}

export function missingSourceKeys(value:string,suggestions:readonly Suggestion[]):Set<string>{
 const known=new Set(suggestions.map(item=>item.id));
 return new Set([...value.matchAll(/\[((?:figma_|image_)[^\[\]\r\n]+)\]/g)].map(match=>match[1]).filter(id=>!known.has(id)));
}
