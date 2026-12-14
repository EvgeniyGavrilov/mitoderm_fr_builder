import {editorFetch} from "../auth/api";

/** Окно создаётся синхронно по жесту пользователя, файл читается через JWT. */
export async function openImage(id:string):Promise<void>{
 const popup=window.open("about:blank","_blank");
 if(!popup)return;
 popup.opener=null;
 popup.document.title="Изображение";
 popup.document.body.textContent="Загружаем изображение…";
 try{
  const response=await editorFetch(`/ui-builder/agent/images/content?id=${encodeURIComponent(id)}`);
  if(!response.ok)throw new Error("Изображение удалено или недоступно");
  const blob=await response.blob();
  if(!["image/png","image/jpeg","image/webp","video/mp4","video/webm"].includes(blob.type))throw new Error("Неверный формат файла");
  if(popup.closed)return;
  const url=URL.createObjectURL(blob);
  popup.location.replace(url);
  // Освобождаем локальную копию после просмотра; серверный оригинал сохраняется.
  window.setTimeout(()=>URL.revokeObjectURL(url),5*60*1000);
 }catch(reason){
  if(!popup.closed)popup.document.body.textContent=reason instanceof Error?reason.message:"Не удалось открыть изображение";
 }
}
