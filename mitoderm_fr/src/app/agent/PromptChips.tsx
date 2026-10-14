import { useState } from "react";
import { X } from "lucide-react";
export function PromptChips({ prompts, onChange, disabled }: {
 prompts: string[]; onChange: (prompts: string[]) => void; disabled: boolean;
}) {
 const [draft,setDraft]=useState("");
 const [error,setError]=useState("");
 function add() {
  const prompt=draft.trim();
  if (!prompt || Array.from(prompt).length > 2000) { setError("Введите промпт от 1 до 2000 символов"); return; }
  if (prompts.some(value=>value.trim()===prompt)) { setError("Промпты не должны повторяться"); return; }
  if (prompts.length >= 30) { setError("Можно добавить максимум 30 промптов"); return; }
  onChange([...prompts,prompt]); setDraft(""); setError("");
 }
 return <div className="agent-prompts">
  <ul aria-label="Промпты контекста" className="agent-prompt-chips">
   {prompts.map((prompt,index)=><li key={`${index}:${prompt}`}><span>{prompt}</span>
    <button type="button" disabled={disabled} aria-label={`Удалить промпт: ${prompt}`} onClick={()=>{onChange(prompts.filter((_,i)=>i!==index));setError("");}}><X size={14}/></button>
   </li>)}
  </ul>
  <div className="agent-prompt-input">
   <input aria-label="Новый промпт" placeholder="Добавьте инструкцию и нажмите Enter" value={draft} disabled={disabled}
    onChange={event=>{setDraft(event.target.value);setError("");}}
    onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();if(!disabled)add();}}}/>
   <button type="button" disabled={disabled || !draft.trim()} onClick={add}>Добавить</button>
  </div>
  {error && <p role="alert">{error}</p>}
 </div>;
}
