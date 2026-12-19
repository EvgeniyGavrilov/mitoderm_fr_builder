import { useRef, useState } from "react";
import { Bot, Trash2 } from "lucide-react";
import { editorFetch } from "../auth/api";
import { VersionToolsPopover } from './VersionToolsPopover';

// Подтверждение относится ко всем версиям компонента и всем его вхождениям.
export function ComponentDelete({componentId,onDeleted,disabled=false,onBusyChange}:{componentId:string;onDeleted:()=>void;disabled?:boolean;onBusyChange?:(busy:boolean)=>void}) {
 const [confirm,setConfirm]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const pending=useRef(false);
 async function remove(){
  if(pending.current || disabled)return;
  pending.current=true;setBusy(true);onBusyChange?.(true);setError("");
  try{
   const response=await editorFetch("/ui-builder/components/delete",{
    method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({componentId}),
   });
   if(!response.ok)throw new Error(await response.text());
   onDeleted();
  }catch(cause){setError(cause instanceof Error?cause.message:"Не удалось удалить компонент");}
  finally{pending.current=false;setBusy(false);onBusyChange?.(false);}
 }
 return <VersionToolsPopover open={confirm} onOpenChange={open=>{setConfirm(open);setError("");}}
  busy={busy || disabled} label="Подтверждение удаления" trigger={<button type="button" className="focus-ring" aria-label="Удалить компонент везде" title="Удалить компонент везде" disabled={disabled || busy}><Trash2 size={18} aria-hidden="true"/></button>}>
   <div role="group" aria-label="Подтверждение удаления">
    <p>Удалить {componentId}, все его версии и все вхождения на страницах?</p>
    <button type="button" className="focus-ring" aria-label={`Подтвердить удаление ${componentId}`} disabled={busy || disabled} onClick={()=>void remove()}>{busy?"Удаляем…":"Удалить"}</button>
    <button type="button" className="focus-ring" data-popover-autofocus disabled={busy || disabled} onClick={()=>{setConfirm(false);setError("");}}>Отмена</button>
   </div>
  {error&&<div><p role="alert">{error}</p><button type="button" className="focus-ring" aria-label="Спросить агента об ошибке удаления" title="Спросить агента об ошибке удаления" onClick={()=>{
   window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{warningDraft:`При удалении компонента ${componentId} появилось предупреждение:\n${error}\n\nЧто это значит?`}}));
   setConfirm(false);
  }}><Bot size={18} aria-hidden="true"/></button></div>}
 </VersionToolsPopover>;
}
