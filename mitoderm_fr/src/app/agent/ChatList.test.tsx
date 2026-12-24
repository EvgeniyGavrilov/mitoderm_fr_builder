import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AgentChat, type AgentState } from "./AgentChat";
import { ChatList } from "./ChatList";

it("uses chat header tabs and restores unsent drafts per chat",async()=>{
 const chats=[{id:"a",title:"First",updatedAt:"2026-12-23",contextTokens:100},{id:"b",title:"Second",updatedAt:"2026-12-23",contextTokens:200}];
 let state:AgentState={threadId:"a",connected:true,busy:false,messages:[{id:"a1",role:"assistant",text:"First reply"}],activities:[],approvals:[],chats};
 const requests:{path:string;body:any}[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  const body=init?.body?JSON.parse(String(init.body)):{};
  if(url.includes("/chats/")) {
   requests.push({path:url,body});
   if(url.endsWith("/select"))state={...state,threadId:body.id,messages:[{id:body.id,role:"assistant",text:body.id==="a"?"First reply":"Second reply"}]};
   if(url.endsWith("/create"))state={...state,threadId:"c",messages:[],chats:[...chats,{id:"c",title:"New",updatedAt:"2026-12-23",contextTokens:0}]};
   if(url.endsWith("/delete"))state={...state,chats:state.chats?.filter(c=>c.id!==body.id)};
  }
  return new Response(JSON.stringify(url.endsWith("/state")?state:url.endsWith("/figma/session")?{status:"notConnected"}:{ok:true,sources:[]}));
 }));
 render(<AgentChat/>);
 fireEvent.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 expect(await screen.findByText("First reply")).toBeInTheDocument();
 const panel=screen.getByRole("region",{name:"Разделы чата"}).querySelector('.agent-history-section.agent-section.agent-section-panel')!;
 expect(within(panel as HTMLElement).getByRole("button",{name:"Список чатов"})).toBeInTheDocument();
 expect(within(panel as HTMLElement).getByRole("button",{name:"Статистика токенов"})).toBeInTheDocument();
 const editor=screen.getByRole("textbox",{name:"Запрос Codex"});
 act(()=>{editor.textContent="Unsent first";fireEvent.input(editor);});
 fireEvent.click(screen.getByRole("button",{name:"Список чатов"}));
 expect(screen.queryByRole("textbox",{name:"Запрос Codex"})).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:/Second Потрачено/}));
 expect(await screen.findByText("Second reply")).toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toHaveTextContent(/^$/));
 fireEvent.click(screen.getByRole("button",{name:"Список чатов"}));
 fireEvent.click(screen.getByRole("button",{name:/First Потрачено/}));
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toHaveTextContent("Unsent first"));
 fireEvent.click(screen.getByRole("button",{name:"Список чатов"}));
 fireEvent.click(screen.getByRole("button",{name:"Новый чат"}));
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toHaveTextContent(/^$/));
 fireEvent.click(screen.getByRole("button",{name:"Список чатов"}));
 fireEvent.click(screen.getByRole("button",{name:"Удалить чат: First"}));
 expect(requests.filter(r=>r.path.endsWith("/delete"))).toHaveLength(0);
 fireEvent.click(screen.getByRole("button",{name:"Удалить историю"}));
 await waitFor(()=>expect(screen.queryByRole("button",{name:"Удалить чат: First"})).toBeNull());
 expect(requests.filter(r=>r.path.endsWith("/delete"))[0].body.id).toBe("a");
 fireEvent.click(screen.getByRole("button",{name:"Статистика токенов"}));
 expect(await screen.findByText(/Точки появятся/)).toBeInTheDocument();
 expect(screen.queryByRole("textbox",{name:"Запрос Codex"})).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Открытый чат"}));
 expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toBeInTheDocument();
});

it("keeps creation and deletion available for a chat whose Codex rollout was removed",async()=>{
 const run=vi.fn(async()=>true);
 render(<ChatList active="current" disabled={false} run={run} chats={[{id:"missing",title:"Local copy",updatedAt:"2026-12-24",contextTokens:100,remoteMissing:true}]}/>);
 expect(screen.getByRole("button",{name:/Local copy Локальная копия/})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Новый чат"})).toBeEnabled();
 fireEvent.click(screen.getByRole("button",{name:"Удалить чат: Local copy"}));
 fireEvent.click(screen.getByRole("button",{name:"Удалить историю"}));
 await waitFor(()=>expect(run).toHaveBeenCalledWith("chats/delete",{id:"missing"}));
 await waitFor(()=>expect(screen.queryByRole("group",{name:"Подтверждение удаления чата"})).toBeNull());
});
