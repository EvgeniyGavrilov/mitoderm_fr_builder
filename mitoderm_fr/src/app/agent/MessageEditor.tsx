import { KeyEditor, type Suggestion } from "./KeyEditor";
export type { Suggestion } from "./KeyEditor";

/** Адаптер поля сообщения: редактор не знает об API чата или Figma. */
export function MessageEditor({value,onChange,suggestions,disabled}:{value:string;onChange:(value:string)=>void;suggestions:readonly Suggestion[];disabled:boolean}) {
 return <KeyEditor value={value} onChange={onChange} suggestions={suggestions} disabled={disabled}
  label="Запрос Codex" placeholder="Опишите изменение или вставьте chip контекста…" className="agent-message-editor" maxLength={12000}/>;
}

// Пока подключены только текстовые chips. Сетевые функции здесь никогда не исполняются.
export function expandMessageKeys(value:string,suggestions:readonly Suggestion[]):string {
 const texts=new Map(suggestions.map(item=>[item.id,item.label]));
 return value.replace(/\[([^\[\]\r\n]+)\]/g,(raw,id:string)=>texts.get(id)??raw);
}
