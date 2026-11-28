import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { editorFetch } from "../auth/api";

// Подтверждение относится ко всем версиям компонента и всем его вхождениям.
export function ComponentDelete({componentId,onDeleted}:{componentId:string;onDeleted:()=>void}) {
 const [confirm,setConfirm]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const pending=useRef(false);
 async function remove(){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError("");
  try{
   const response=await editorFetch("/ui-builder/components/delete",{
    method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({componentId}),
   });
   if(!response.ok)throw new Error(await response.text());
   onDeleted();
  }catch(cause){setError(cause instanceof Error?cause.message:"Не удалось удалить компонент");}
  finally{pending.current=false;setBusy(false);}
 }
 return <div style={{cursor:"default",maxWidth:320}}>
  {!confirm?<button type="button" className="focus-ring" aria-label="Удалить компонент везде" title="Удалить компонент везде" onClick={()=>setConfirm(true)}><Trash2 size={18} aria-hidden="true"/><span>Удалить везде</span></button>:
   <div role="group" aria-label="Подтверждение удаления">
    <p>Удалить {componentId}, все его версии и все вхождения на страницах?</p>
    <button type="button" className="focus-ring" aria-label={`Подтвердить удаление ${componentId}`} disabled={busy} onClick={()=>void remove()}>{busy?"Удаляем…":"Удалить"}</button>
    <button type="button" className="focus-ring" disabled={busy} onClick={()=>{setConfirm(false);setError("");}}>Отмена</button>
   </div>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
