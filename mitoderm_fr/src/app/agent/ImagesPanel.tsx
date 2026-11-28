import { Images as SectionIcon } from "lucide-react";
import {useEffect,useState} from "react";
import {Image as ImageIcon,Plus} from "lucide-react";
import {ChatSection} from "./ChatSection";
import {openImage} from "./openImage";
import {editorFetch} from "../auth/api";

export type ImageSource={id:string;name:string;description:string;url?:string;mime?:string;size?:number};
type Request=(path:string,body?:unknown,signal?:AbortSignal)=>Promise<{source?:ImageSource;ok?:boolean}>;
const maxBytes=50*1024*1024;
function encodeFile(file:File):Promise<string>{return new Promise((resolve,reject)=>{
 const reader=new FileReader();reader.onerror=()=>reject(new Error("Не удалось прочитать файл"));
 reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.readAsDataURL(file);
});}

// В браузере хранятся только метаданные. Файл и функция принадлежат профилю на Go.
export function ImagesPanel({sources,request,onSource,onDelete,disabled}:{sources:ImageSource[];request:Request;onSource:(source:ImageSource)=>void;onDelete:(id:string)=>void;disabled:boolean}){
 const [creating,setCreating]=useState(false),[selected,setSelected]=useState<ImageSource|null>(null);
 const [name,setName]=useState(""),[description,setDescription]=useState(""),[url,setURL]=useState("");
 const [file,setFile]=useState<File|null>(null),[pending,setPending]=useState(false),[error,setError]=useState("");
 const [confirm,setConfirm]=useState(false),[preview,setPreview]=useState("");
 useEffect(()=>{
  setPreview("");if(!selected)return;
  const controller=new AbortController();let objectURL="";
  void editorFetch(`/ui-builder/agent/images/content?id=${encodeURIComponent(selected.id)}`,{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw new Error("preview unavailable");const blob=await response.blob();
   if(!controller.signal.aborted){objectURL=URL.createObjectURL(blob);setPreview(objectURL);}
  }).catch(()=>{/* Ошибка предпросмотра не удаляет сохранённый источник. */});
  return()=>{controller.abort();if(objectURL)URL.revokeObjectURL(objectURL);};
 },[selected?.id]);
 function create(){setCreating(true);setSelected(null);setName("");setDescription("");setURL("");setFile(null);setError("");setConfirm(false);}
 async function save(){
  if(pending)return;setPending(true);setError("");
  try{
   if(file&&file.size>maxBytes)throw new Error("Файл больше 50 МБ");
   const value=await request("images",{name,description,...(file?{data:await encodeFile(file)}:{url})});
   if(!value.source?.id)throw new Error("Сервис не вернул изображение");
   onSource(value.source);setSelected(value.source);setCreating(false);setFile(null);
  }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setPending(false);}
 }
 async function remove(){
  if(!selected||pending)return;setPending(true);setError("");
  try{const value=await request("images/delete",{id:selected.id});if(!value.ok)throw new Error("Удаление не подтверждено");onDelete(selected.id);setSelected(null);setConfirm(false);}
  catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setPending(false);}
 }
 return <ChatSection icon={SectionIcon} order={1} title="Изображения" className="agent-figma-panel agent-images-panel">
  <div className="agent-account-grid agent-figma-source-grid" role="group" aria-label="Сохранённые изображения">
   {sources.map(source=><button type="button" className="agent-account-tile" key={source.id} title={source.name} aria-label={`Изображение: ${source.name}`} onContextMenu={event=>{event.preventDefault();void openImage(source.id);}} aria-pressed={selected?.id===source.id} disabled={pending} onClick={()=>{setSelected(source);setCreating(false);setConfirm(false);setError("");}}><ImageIcon size={16}/><span className="agent-figma-source-name">{source.name}</span></button>)}
   <button type="button" className="agent-account-tile" aria-label="Новое изображение" aria-pressed={creating} disabled={disabled||pending} onClick={create}><Plus size={16}/></button>
  </div>
  {creating&&<div className="agent-figma-source-form">
   <p>PNG или JPEG до 50 МБ. Выберите файл или прямую HTTPS-ссылку.</p>
   <label>Название изображения<input value={name} maxLength={100} disabled={pending||disabled} onChange={e=>setName(e.target.value)}/></label>
   <label>Описание изображения<textarea value={description} maxLength={2000} disabled={pending||disabled} onChange={e=>setDescription(e.target.value)}/></label>
   <label>Файл изображения<input type="file" accept="image/png,image/jpeg" disabled={pending||disabled} onChange={e=>{setFile(e.target.files?.[0]??null);setURL("");}}/></label>
   <label>Ссылка на изображение<input type="url" value={url} disabled={pending||disabled||!!file} onChange={e=>setURL(e.target.value)}/></label>
   {file&&<button type="button" disabled={pending} onClick={()=>setFile(null)}>Использовать ссылку вместо файла</button>}
   <button type="button" disabled={pending||disabled||!name.trim()||(!file&&!url.trim())} onClick={()=>void save()}>{pending?"Сохраняем…":"Сохранить и добавить"}</button>
  </div>}
  {selected&&<div className="agent-figma-source-form">
   <strong>{selected.name}</strong><p>{selected.description}</p>
   {preview&&<><img className="agent-image-preview" onContextMenu={event=>{event.preventDefault();void openImage(selected.id);}} src={preview} alt={selected.name}/><a href={preview} target="_blank" rel="noopener noreferrer">Открыть изображение</a></>}
   <button type="button" disabled={disabled||pending} onClick={()=>onSource(selected)}>Вставить в сообщение</button>
   <button type="button" disabled={disabled||pending} onClick={()=>setConfirm(true)}>Удалить изображение</button>
   {confirm&&<div><p>Удалить локальный файл? Его chips станут недоступны.</p><button type="button" disabled={pending||disabled} onClick={()=>void remove()}>Подтвердить удаление изображения</button><button type="button" disabled={pending} onClick={()=>setConfirm(false)}>Отмена</button></div>}
  </div>}
  {error&&<p role="alert">{error}</p>}
 </ChatSection>;
}
