import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { tokens, type ChatSummary } from "./TokenUsage";

export function ChatList({chats,active,disabled,run}:{chats:ChatSummary[];active:string;disabled:boolean;run:(path:string,body?:unknown)=>Promise<boolean>}) {
 const [deleting,setDeleting]=useState<string|null>(null);
 return <div className="agent-chat-list" aria-label="Список чатов">
  <div className="agent-chat-list-heading"><strong>Чаты</strong><button type="button" disabled={disabled} onClick={()=>void run("chats/create",{})}><Plus size={14}/>Новый чат</button></div>
  <ul>{chats.map(chat=><li key={chat.id}>
   <button type="button" className="agent-chat-choice" aria-pressed={chat.id===active} disabled={disabled||chat.remoteMissing} title={chat.remoteMissing?"История Codex удалена; локальная копия доступна только для удаления":undefined} onClick={()=>void run("chats/select",{id:chat.id})}>
    <span>{chat.title}</span><small>{chat.remoteMissing?"Локальная копия · история Codex удалена":`${chat.id===active?"Активный · ":""}Потрачено: ${chat.usage?tokens(chat.usage.total.totalTokens):"нет данных"} · контекст: ${chat.contextTokens===null?"неизвестен":`≈${tokens(chat.contextTokens)}`}`}</small>
   </button>
   <button type="button" aria-label={`Удалить чат: ${chat.title}`} disabled={disabled} onClick={()=>setDeleting(chat.id)}><Trash2 size={14}/></button>
  </li>)}</ul>
  {deleting && <div role="group" aria-label="Подтверждение удаления чата"><p>Удалить историю этого чата? Изменённые им файлы проекта останутся.</p><button type="button" disabled={disabled} onClick={()=>{void run("chats/delete",{id:deleting}).then(ok=>{if(ok)setDeleting(null);});}}>Удалить историю</button><button type="button" onClick={()=>setDeleting(null)}>Отмена</button></div>}
 </div>;
}
