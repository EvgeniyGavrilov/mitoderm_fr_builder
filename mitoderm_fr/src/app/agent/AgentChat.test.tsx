import * as identityCatalog from "@app/config/identityCatalog";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getVersionOverrides } from "@app/versioning/versions";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AgentChat, type AgentState } from "./AgentChat";
import { sceneGenerationRequest } from '../scene-animation/sceneDocument';

it('shows a removable 3D chip and sends its scene rules without HTML mode instructions', async () => {
 const bodies: any[] = [];
 const state: AgentState = { threadId:'t',connected:true,busy:false,messages:[],activities:[],approvals:[] };
 vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
  if (url.endsWith('/message')) { bodies.push(JSON.parse(String(init?.body))); return new Response(JSON.stringify({ok:true})); }
  if (url.includes('/agent-context')) return new Response(JSON.stringify({revision:'r1',context:{componentId:'Example',version:'v1',componentPath:'Example/v1',prompts:[]}}));
  if (url.includes('/versions/prepare')) return new Response(JSON.stringify({nextVersion:'v2'}));
  return new Response(JSON.stringify(url.endsWith('/state') ? state : {sources:[]}));
 }));
 render(<AgentChat />);
 act(() => window.dispatchEvent(new CustomEvent('mitoderm-agent-open', {detail:{componentId:'Example',version:'v1',sceneGeneration:sceneGenerationRequest('Example','v1')}})));
 const editor = screen.getByRole('textbox', {name:'Запрос Codex'});
 expect(editor.querySelector('[data-template-key="scene_3d"]')).toHaveTextContent('3D');
 expect(editor.textContent).not.toMatch(/HTML|переключател|ревизи/);
 await waitFor(() => expect(screen.getByRole('button',{name:'Отправить'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Отправить'}));
 await waitFor(() => expect(bodies).toHaveLength(1));
 expect(bodies[0].text).toContain('OBJECT_STANDARD.md'); expect(bodies[0].text).toContain('scene.json');
 expect(bodies[0].text).not.toMatch(/HTML|переключател|ревизи/);
 expect(bodies[0].context.sceneGeneration).not.toHaveProperty('reference');
 setMessage('Измени цвет');
 await waitFor(() => expect(screen.getByRole('button',{name:'Отправить'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Отправить'}));
 await waitFor(() => expect(bodies).toHaveLength(2));
 expect(bodies[1].text).toBe('Измени цвет'); expect(bodies[1].context).not.toHaveProperty('sceneGeneration');
});

it("connects, submits messages, renders replies, and interrupts a running turn", async () => {
  let state: AgentState = { account: { type: "chatgpt", email: "one@example.com" }, threadId: "thread", connected: true, busy: false, messages: [], approvals: [], activities: [] };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.endsWith("/message")) state = { ...state, busy: true, messages: [{ id: "u", role: "user", text: body.text }, { id: "a", role: "assistant", text: "Изучаю Footer" }], activities: ["Read Footer.tsx"] };
    if (url.endsWith("/interrupt")) state = { ...state, busy: false };
    return new Response(JSON.stringify(url.endsWith("/figma/session") ? {status:"notConnected"} : url.endsWith("/state") ? state : { ok: true }));
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button", { name: "Открыть чат Codex" }));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Запрос Codex" })).toHaveAttribute("contenteditable","true"));
  expect(screen.queryByRole("button", { name: "Подключить Codex" })).toBeNull();
  await user.type(screen.getByRole("textbox", { name: "Запрос Codex" }), "Создай Footer v4");
  await user.click(screen.getByRole("button", { name: "Отправить" }));
  expect(await screen.findByText("Изучаю Footer")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })) .toHaveTextContent(/^$/);
  await user.click(screen.getByRole("button", { name: "Остановить" }));
  await waitFor(() => expect(screen.queryByText("Codex работает…")).toBeNull());
  expect(fetchMock).toHaveBeenCalledWith("/ui-builder/agent/message", expect.objectContaining({ body: JSON.stringify({ threadId:"thread", text: "Создай Footer v4" }) }));
});

it("opens from component context and sends explicit approval decisions", async () => {
  const state: AgentState = { threadId: "t", connected: true, busy: true, messages: [], activities: [], approvals: [{ id: "7", method: "item/fileChange/requestApproval", details: { reason: "Write a file" } }] };
  const mock = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("/figma/session") ? {status:"notConnected"} : url.endsWith("/state") ? state : { ok: true })));
  vi.stubGlobal("fetch", mock);
  const user = userEvent.setup();
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId: "Footer", version: "v3" } })));
  expect(screen.getByRole("textbox", { name: "Запрос Codex" }).textContent).toBe("");
  await user.click(await screen.findByRole("button", { name: "Отклонить" }));
  expect(mock).toHaveBeenCalledWith("/ui-builder/agent/approval", expect.objectContaining({ body: JSON.stringify({ id: "7", decision: "decline" }) }));
});

it("keeps the draft and displays a server error after a failed submission", async () => {
  const state: AgentState = { threadId: "t", connected: true, busy: false, messages: [], activities: [], approvals: [] };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/message") ? new Response("Codex stopped", { status: 502 }) : new Response(JSON.stringify(url.endsWith("/figma/session") ? {status:"notConnected"} : state))));
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button", { name: "Открыть чат Codex" }));
  setMessage("Keep my request");
  await user.click(screen.getByRole("button", { name: "Отправить" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Codex stopped");
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })).toHaveTextContent("Keep my request");
});

it("starts OpenAI login, shows account and clears the old chat when switching accounts", async () => {
  vi.spyOn(window, "open").mockReturnValue(null);
  let state: AgentState = {threadId:"",connected:false,busy:false,messages:[],activities:[],approvals:[]};
  const mock = vi.fn(async (url: string) => {
    if (url.endsWith("/login")) state = {...state, login:{loginId:"pending",authUrl:"https://auth.openai.com/test"}};
    if (url.endsWith("/logout")) state = {threadId:"",connected:false,busy:false,messages:[],activities:[],approvals:[]};
    return new Response(JSON.stringify(url.endsWith("/state") ? state : {ok:true}));
  });
  vi.stubGlobal("fetch",mock);
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
  await user.click(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
  await user.click(screen.getByRole("button",{name:"Войти в OpenAI"}));
  expect(await screen.findByRole("link",{name:"Открыть вход в OpenAI"})).toHaveAttribute("href","https://auth.openai.com/test");
  // Имитируем успешный callback: следующий polling получит аккаунт.
  state = {...state,connected:true,threadId:"thread",login:undefined,account:{type:"chatgpt",email:"first@example.com"},messages:[{id:"1",role:"assistant",text:"Old account message"}]};
  expect(await screen.findByText("first@example.com")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"Чат"}));
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })).toHaveAttribute("contenteditable","true");
  expect(mock.mock.calls.some(([url]) => url.endsWith("/connect"))).toBe(false);
  await user.type(screen.getByRole("textbox", { name: "Запрос Codex" }),"Old account draft");
  await user.click(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
  await user.click(screen.getByRole("button",{name:"Выйти из OpenAI"}));
  expect(await screen.findByRole("button",{name:"Войти в OpenAI"})).toBeInTheDocument();
  expect(screen.queryByText("Old account message")).toBeNull();
  await user.click(screen.getByRole("button",{name:"Чат"}));
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })) .toHaveTextContent(/^$/);
  await user.click(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
  state = {...state,account:{type:"chatgpt",email:"second@example.com"}};
  expect(await screen.findByText("second@example.com")).toBeInTheDocument();
  expect(screen.queryByText("first@example.com")).toBeNull();
});

it("disables account switching during an active task", async () => {
  const state: AgentState = {threadId:"t",connected:true,busy:true,messages:[],activities:[],approvals:[],account:{type:"chatgpt",email:"first@example.com"}};
  vi.stubGlobal("fetch",vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("/figma/session") ? {status:"notConnected"} : state))));
  render(<AgentChat />);
  fireEvent.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
  fireEvent.click(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
  expect(await screen.findByRole("button",{name:"Выйти из OpenAI"})).toBeDisabled();
});

it("puts builder instructions and stable insertion anchors into the draft", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify({ threadId: "", connected: false, busy: false, messages: [], activities: [], approvals: [] }))));
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { builder: {
    sourceFile: "src/app/pages/Home/v1/Home.tsx", collection: "pageBlocks", afterKey: "hero", beforeKey: "spotlight",
  } } })));
  const draft = screen.getByRole("textbox", { name: "Запрос Codex" }) as HTMLDivElement;
  expect(draft.textContent).toContain("ComponentBuilder/README.md");
  expect(draft.textContent).toContain('"afterKey": "hero"');
  expect(draft.textContent).toContain('"beforeKey": "spotlight"');
  await act(async () => {});
});

it("opens translation help with the complete language context and sends it with the prepared draft", async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ threadId: "", connected: true, busy: false, messages: [], activities: [], approvals: [] })));
  vi.stubGlobal("fetch", fetchMock);
  const translation = {
    id: '["footer.company","Company","Компания","החברה"]',
    key: "footer.company",
    targetLanguage: "ru",
    values: { en: "Company", ru: "Черновик", he: "החברה" },
  };
  const user = userEvent.setup();
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { translation } })));
  expect(screen.getByRole("complementary", { name: "Чат Codex" })).toHaveAttribute("data-translation-context", "true");
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })).toHaveTextContent("Помоги с переводом на RU");
  expect(screen.getByRole("textbox", { name: "Запрос Codex" })).toHaveTextContent("footer.company");
  await user.click(screen.getByRole("button", { name: "Контекст запроса" }));
  const summary = screen.getByRole("button", { name: "Контекст запроса" });
  const details = document.getElementById(summary.getAttribute("aria-controls")!)!;
  expect(JSON.parse(details.querySelector("pre")!.textContent!).translation).toEqual(translation);
  await user.click(screen.getByRole("button", { name: "Чат", exact: true }));
  const send = screen.getByRole("button", { name: "Отправить" });
  await waitFor(() => expect(send).toBeEnabled());
  await user.click(send);
  const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/agent/message"))!;
  const body = JSON.parse(String(call[1].body));
  expect(body.text).toContain("Помоги с переводом на RU");
  expect(body.context.translation).toEqual(translation);
});

it("shows a collapsible formatted context and replaces it when another version is selected", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify({ threadId: "", connected: false, busy: false, messages: [], activities: [], approvals: [] }))));
  const user = userEvent.setup();
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId: "Footer", version: "v4" } })));
  const summary = screen.getByRole("button", {name:"Контекст запроса"});
  const details = document.getElementById(summary.getAttribute("aria-controls")!)!;
  expect(summary).toHaveAttribute("aria-expanded","false");
  await user.click(summary);
  expect(summary).toHaveAttribute("aria-expanded","true");
  const json = details.querySelector("pre")!.textContent!;
  expect(JSON.parse(json)).toMatchObject({ componentId: "Footer", version: "v4", componentPath: "Footer/v4", guidelinePath: "src/app/components/GUIDELINES.md", prompts: [] });
  expect(json).toContain('\n  "componentId": "Footer"');
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId: "CTA", version: "v2" } })));
  expect(JSON.parse(details.querySelector("pre")!.textContent!)).toMatchObject({ componentId: "CTA", version: "v2", componentPath: "CTA/v2" });
  await user.click(summary);
  expect(summary).toHaveAttribute("aria-expanded","false");
});

it("sends the displayed chips as structured context separately from the user request", async()=>{
 const context={componentId:"Intro",version:"v1",componentPath:"Intro/v1",guidelinePath:"src/app/components/GUIDELINES.md",prompts:["Сохрани RTL"]};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string)=>new Response(JSON.stringify(url.includes("agent-context")?{context,revision:"r1"}:state)));
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();
 act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId:"Intro",version:"v1"}})));
 await user.click(screen.getByRole("button", {name: "Контекст запроса"}));
 expect(await screen.findByRole("button",{name:"Удалить промпт: Сохрани RTL"})).toBeInTheDocument();
 await user.type(screen.getByRole("textbox",{name:"Новый промпт"}),"Сохрани шрифты{Enter}");
 setMessage("Измени заголовок ");
 await user.click(screen.getByRole("button",{name:"Сохрани RTL"}));
 expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector("[data-template-key]")).toHaveTextContent("Сохрани RTL");
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 const call=mock.mock.calls.find(([url])=>url.endsWith("/message"))!;
 const body=JSON.parse(String((call as unknown as [string,RequestInit])[1].body));
 expect(body.text).toBe("Измени заголовок Сохрани RTL");expect(body.context.prompts).toEqual(["Сохрани RTL","Сохрани шрифты"]);
 expect(body.context.componentId).toBe("Intro");
});

it("keeps archived Figma routes disabled in the new panel",async()=>{
 const mock=vi.fn(async(_url: string)=>new Response(JSON.stringify({threadId:"",connected:false,busy:false,messages:[],activities:[],approvals:[]})));
 vi.stubGlobal("fetch",mock);
 render(<AgentChat/>);
 await userEvent.setup().click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 expect(screen.queryByRole("region",{name:"Источники Figma"})).not.toBeInTheDocument();
 expect(mock.mock.calls.some(args=>/figma\/connections/.test(String(args[0])))).toBe(false);
});

function setMessage(value: string) { const chat=screen.getByRole("button",{name:"Чат"});if(chat.getAttribute("aria-expanded")!=="true")fireEvent.click(chat); const editor=screen.getByRole("textbox",{name:"Запрос Codex"});editor.textContent=value; const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);fireEvent.input(editor); }

it("inserts a persisted Figma source as an atomic key in the editor",async()=>{
 const source={id:"figma_mock",name:"Card",description:"Main card",url:"https://www.figma.com/design/abc/Test?node-id=1-2",email:"me@example.com",connectionId:"figma_preview",options:{designContext:true,screenshot:true,metadata:false,variables:false}};
 const mock=vi.fn(async(url:string,init?:RequestInit)=>new Response(JSON.stringify(url.endsWith("/figma/sources")?(init?.method==="POST"?{source}:{sources:[]}):url.endsWith("/figma/session")?{status:"connected",email:"me@example.com"}:{threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]})));
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));await user.click(screen.getByRole("button", {name: "Figma"}));await screen.findByText("me@example.com");
 await user.click(screen.getByRole("button",{name:"Новый макет Figma"}));
 await user.type(screen.getByLabelText("Название макета"),"Card");await user.type(screen.getByLabelText("Описание макета"),"Main card");await user.type(screen.getByLabelText("Ссылка на макет Figma"),source.url);await user.click(screen.getByRole("button",{name:"Добавить в контекст"}));
 await user.click(screen.getByRole("button",{name:"Чат"}));
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="figma_mock"]')).toHaveTextContent(/^Card$/));
 const open=vi.spyOn(window,"open").mockReturnValue(null);
 fireEvent.contextMenu(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="figma_mock"]')!);
 expect(open).toHaveBeenCalledWith(source.url,"_blank","noopener,noreferrer");open.mockRestore();
});

it("marks a deleted source red, prevents sending, and preserves the draft",async()=>{
 const source={id:"figma_mock",name:"Card",description:"Main card",url:"https://www.figma.com/design/abc/Test?node-id=1-2",email:"me@example.com",connectionId:"figma_preview",options:{designContext:true,screenshot:true,metadata:false,variables:false}};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string)=>new Response(JSON.stringify(url.endsWith("/figma/sources")?{sources:[source]}:url.endsWith("/delete")?{ok:true}:url.endsWith("/figma/session")?{status:"connected",email:"me@example.com"}:state)));
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 await user.click(await screen.findByRole("button",{name:"Card"}));
 expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled();
 await user.click(screen.getByRole("button",{name:"Figma"}));await user.click(screen.getByRole("button",{name:"Макет: Card"}));
 await user.click(screen.getByRole("button",{name:"Удалить макет"}));await user.click(screen.getByRole("button",{name:"Подтвердить удаление"}));
 await user.click(screen.getByRole("button",{name:"Чат"}));
 const editor=screen.getByRole("textbox",{name:"Запрос Codex"});
 await waitFor(()=>expect(editor.querySelector('[data-template-key="figma_mock"]')).toHaveClass("key-chip--invalid"));
 expect(screen.getByRole("button",{name:"Отправить"})).toBeDisabled();
 fireEvent.submit(editor.closest("form")!);
 expect(mock.mock.calls.some(([url])=>url.endsWith("/message"))).toBe(false);
 setMessage("Only text");expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled();
});

it("keeps the composer inside the chat section of the shared region",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]}))));
 render(<AgentChat/>);await userEvent.setup().click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 const chat=screen.getByRole("complementary",{name:"Чат Codex"});
 const region=screen.getByRole("region",{name:"Разделы чата"});
 expect(region.parentElement).toBe(chat);
 expect(screen.getByRole("navigation",{name:"Вкладки чата"})).toContainElement(screen.getByRole("button",{name:"Figma"}));
 expect(screen.getByRole("navigation",{name:"Вкладки чата"})).toContainElement(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
 const composer=screen.getByRole("textbox",{name:"Запрос Codex"}).closest("form")!;
 expect(region).toContainElement(composer);
 expect(screen.getByRole("region",{name:"Чат"})).toContainElement(composer);
});

it("hides the entire chat while settings are open and preserves history and the draft",async()=>{
 const state={threadId:"t",connected:true,busy:false,messages:[{id:"a",role:"assistant",text:"Saved reply"}],activities:[],approvals:[]};
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify(state))));
 render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 const chat=screen.getByRole("button",{name:"Чат"});expect(chat).toHaveAttribute("aria-expanded","true");
 expect(await screen.findByRole("log",{name:"Сообщения Codex"})).toHaveTextContent("Saved reply");
 await user.type(screen.getByRole("textbox",{name:"Запрос Codex"}),"Draft stays");
 await user.click(screen.getByRole("button",{name:"Figma"}));
 expect(chat).toHaveAttribute("aria-expanded","false");expect(screen.queryByRole("log")).not.toBeInTheDocument();
 expect(screen.queryByRole("textbox",{name:"Запрос Codex"})).not.toBeInTheDocument();expect(screen.queryByRole("button",{name:"Отправить"})).not.toBeInTheDocument();
 await user.click(chat);expect(screen.getByRole("log")).toHaveTextContent("Saved reply");
 expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toHaveTextContent("Draft stays");
 await user.click(chat);expect(screen.queryByRole("textbox",{name:"Запрос Codex"})).not.toBeInTheDocument();
});

it("saves dropped WebP files in Images, inserts their chips and renames them",async()=>{
 const source={id:"image_webp",name:"reference",description:"",mime:"image/webp",size:4};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith("/images/rename"))return Response.json({source:{...source,name:"Renamed reference"}});
  if(url.endsWith("/images")&&init?.method==="POST")return Response.json({source});
  if(url.endsWith("/images")||url.endsWith("/figma/sources"))return Response.json({sources:[]});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 const composer=screen.getByRole("textbox",{name:"Запрос Codex"}).closest("form")!;
 fireEvent.drop(composer,{dataTransfer:{types:["Files"],files:[new File(["webp"],"reference.webp",{type:"image/webp"})]}});
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="image_webp"]')).toHaveTextContent("reference"));
 const call=mock.mock.calls.find(([url,init])=>url.endsWith("/images")&&init?.method==="POST") as unknown as [string,RequestInit];
 expect(JSON.parse(String(call[1].body))).toMatchObject({name:"reference",description:"",data:expect.any(String)});
 await user.click(screen.getByRole("button",{name:"Изображения"}));await user.click(screen.getByRole("button",{name:"Изображение: reference"}));
 await user.clear(screen.getByLabelText("Название изображения"));await user.type(screen.getByLabelText("Название изображения"),"Renamed reference");await user.click(screen.getByRole("button",{name:"Сохранить название"}));
 await user.click(screen.getByRole("button",{name:"Чат"}));
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="image_webp"]')).toHaveTextContent("Renamed reference"));
 expect(JSON.parse(String((mock.mock.calls.find(([url])=>url.endsWith("/images/rename")) as unknown as [string,RequestInit])[1].body))).toEqual({id:source.id,name:"Renamed reference"});
});

it("restores image chips, sends their keys and marks a deleted image invalid",async()=>{
 const source={id:"image_saved",name:"Photo reference",description:"Colors",mime:"image/png",size:100};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string)=>new Response(JSON.stringify(url.endsWith("/images")?{sources:[source]}:url.endsWith("/images/delete")?{ok:true}:state)));
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 await user.click(await screen.findByRole("button",{name:source.name}));
 expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="image_saved"]')).toHaveTextContent(source.name);
 await user.click(screen.getByRole("button",{name:"Изображения"}));await user.click(screen.getByRole("button",{name:`Изображение: ${source.name}`}));
 await user.click(screen.getByRole("button",{name:"Удалить изображение"}));await user.click(screen.getByRole("button",{name:"Подтвердить удаление изображения"}));await user.click(screen.getByRole("button",{name:"Чат"}));
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="image_saved"]')).toHaveClass("key-chip--invalid"));
 expect(screen.getByRole("button",{name:"Отправить"})).toBeDisabled();
 expect(mock.mock.calls.some(([url])=>url.endsWith("/message"))).toBe(false);
});

it("waits for publication before switching, keeps the chat and reuses a failed operation", async () => {
 const state:any={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 let attempts=0;
 const mock=vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.includes("/versions/prepare?")) return new Response(JSON.stringify({nextVersion:"v3"}));
  if(url.includes("agent-context")) {
   const version=new URL(url,"http://local").searchParams.get("version")!;
   return new Response(JSON.stringify({revision:"r1",context:{componentId:"Example",version,componentPath:`Example/${version}`,guidelinePath:"src/app/components/GUIDELINES.md",prompts:[]}}));
  }
  if(url.endsWith("/message")) {
   attempts++;
   if(attempts===1)return new Response("Context source failed",{status:502});
   return new Response(JSON.stringify({ok:true,context:{componentId:"Example",version:"v3",componentPath:"Example/v3",guidelinePath:"src/app/components/GUIDELINES.md",prompts:[]}}));
  }
  return new Response(JSON.stringify(state));
 });
 vi.stubGlobal("fetch",mock);
 render(<AgentChat/>);
 const user=userEvent.setup();
 act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId:"Example",version:"v2"}})));
 setMessage("Change design ");
 await user.click(await screen.findByRole("button",{name:"v3"}));
 const send=screen.getByRole("button",{name:"Отправить"});
 await waitFor(()=>expect(send).toBeEnabled());
 await user.click(send);
 await waitFor(()=>expect(attempts).toBe(1));
 await waitFor(()=>expect(send).toBeEnabled());
 await user.click(send);
 await waitFor(()=>expect(attempts).toBe(2));
 const bodies=mock.mock.calls.filter(([url])=>url.endsWith("/message")).map(([,init])=>JSON.parse(String(init?.body)));
 expect(bodies[0].text).toContain("[copy_version]");
 expect(bodies[0].versionAction).toMatchObject({componentId:"Example",sourceVersion:"v2"});
 expect(bodies[1].versionAction.operationId).toBe(bodies[0].versionAction.operationId);
 expect(getVersionOverrides().Example).toBeUndefined();
 state.publishedVersion={operationId:bodies[0].versionAction.operationId,componentId:"Example",version:"v3",context:{componentId:"Example",version:"v3",componentPath:"Example/v3",guidelinePath:"src/app/components/GUIDELINES.md",prompts:[]}};
 await waitFor(()=>expect(getVersionOverrides().Example).toBe("v3"),{timeout:2500});
 expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toBeVisible();
 await waitFor(()=>expect(JSON.parse(screen.getByLabelText("JSON контекста запроса").textContent!)).toMatchObject({version:"v3",componentPath:"Example/v3"}));
});

it("sends the exact owner of a selected page block in agent context",async()=>{
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const owner={sourceFile:"src/app/pages/Test/v1/components-list.json",blockKey:"middle",expectedVersion:"v2"};
 const mock=vi.fn(async(url:string)=>{
  if(url.includes("agent-context"))return Response.json({revision:"r",context:{componentId:"Example",version:"v2",prompts:[]}});
  if(url.includes("/versions/prepare?"))return Response.json({nextVersion:"v3"});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);
 render(<AgentChat/>);
 act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId:"Example",version:"v2",owner}})));
 setMessage("Update this block");
 const user=userEvent.setup();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 await waitFor(()=>expect(mock.mock.calls.some(([url])=>url.endsWith("/message"))).toBe(true));
 const call=mock.mock.calls.find(([url])=>url.endsWith("/message")) as unknown as [string,RequestInit];
 expect(JSON.parse(String(call[1].body)).context.owner).toEqual(owner);
});


it("clears the draft when switching components, keeps the same-context draft and sends context separately", async()=>{
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string)=>{
  if(url.includes("agent-context")){const query=new URL(url,"http://local").searchParams;return Response.json({revision:"r",context:{componentId:query.get("componentId"),version:query.get("version"),prompts:[]}});}
  if(url.includes("/versions/prepare?"))return Response.json({nextVersion:"v3"});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);
 render(<AgentChat/>);
 const open=(componentId:string,version:string)=>act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId,version}})));
 open("Footer","v3");
 expect(screen.getByRole("textbox",{name:"Запрос Codex"}).textContent).toBe("");
 setMessage("My draft");
 open("Footer","v3");
 expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toHaveTextContent("My draft");
 open("ExocellMaskMain","v2");
 expect(screen.getByRole("textbox",{name:"Запрос Codex"}).textContent).toBe("");
 setMessage("Change lighting");
 const user=userEvent.setup();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 const call=mock.mock.calls.find(([url])=>url.endsWith("/message")) as unknown as [string,RequestInit];
 expect(JSON.parse(String(call[1].body))).toMatchObject({text:"Change lighting",context:{componentId:"ExocellMaskMain",version:"v2",componentPath:"ExocellMaskMain/v2"}});
 setMessage("Version two draft");
 open("ExocellMaskMain","v1");
 expect(screen.getByRole("textbox",{name:"Запрос Codex"}).textContent).toBe("");
});

it("runs a page copy chip with page context and keeps the chat open after publication",async()=>{
 const state:any={threadId:"thread",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.includes("/pages/versions/prepare?"))return Response.json({nextVersion:"v2"});
  if(url.includes("/pages/agent-context?"))return Response.json({revision:"r",context:{kind:"page",entityId:"Home",version:new URL(url,"http://local").searchParams.get("version"),prompts:["Keep sections"]}});
  if(url==="/ui-builder/routes")return Response.json({routes:[],revision:"saved"});
  if(url.endsWith("/message")) {
   const body=JSON.parse(String(init?.body));
   state.publishedVersion={kind:"page",entityId:"Home",version:"v2",routeOwner:{routeId:"home"},operationId:body.versionAction.operationId,context:{kind:"page",entityId:"Home",entityPath:"Home/v2",version:"v2",prompts:[]}};
   return Response.json({ok:true,context:state.publishedVersion.context});
  }
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();
 act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{kind:"page",entityId:"Home",version:"v1",routeOwner:{routeId:"home"}}})));
 await user.click(await screen.findByRole("button",{name:"v2"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 await waitFor(()=>expect(mock.mock.calls.some(([url])=>url.endsWith("/message"))).toBe(true));
 const body=JSON.parse(String(mock.mock.calls.find(([url])=>url.endsWith("/message"))![1]!.body));
 expect(body.versionAction).toMatchObject({kind:"page",entityId:"Home",sourceVersion:"v1"});
 expect(body.context).toMatchObject({kind:"page",entityId:"Home",routeOwner:{routeId:"home"},prompts:["Keep sections"]});
 await waitFor(()=>expect(JSON.parse(screen.getByLabelText("JSON контекста запроса").textContent!)).toMatchObject({entityPath:"Home/v2",version:"v2"}));
 expect(getVersionOverrides().Home).toBeUndefined();
 expect(screen.getByRole("textbox",{name:"Запрос Codex"})).toBeVisible();
});

it("keeps the new-version chip from the passport when lookup fails",async()=>{
 const identity=vi.spyOn(identityCatalog,"getVersionIdentity").mockReturnValue({id:"SavedComponent",kind:"component",recommendedVersion:"v1",versions:["v1","v21"],nextVersionNumber:22});
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string)=>{
  if(url.includes("/versions/prepare?"))return new Response("temporarily unavailable",{status:503});
  if(url.includes("agent-context"))return Response.json({revision:"r",context:{componentId:"SavedComponent",version:"v21",prompts:[]}});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);
 const view=render(<AgentChat/>);
 try {
  act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId:"SavedComponent",version:"v21"}})));
  expect(await screen.findByRole("button",{name:"v22"})).toBeVisible();
  await waitFor(()=>expect(mock.mock.calls.some(([url])=>url.includes("/versions/prepare?"))).toBe(true));
  expect(screen.getByRole("button",{name:"v22"})).toBeVisible();
  await userEvent.setup().click(screen.getByRole("button",{name:"v22"}));
  expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="copy_version"]')).toBeInTheDocument();
 } finally {view.unmount();identity.mockRestore();}
});

it("continues an interrupted copy in the prepared version without another copy chip",async()=>{
 const state:any={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const prepared={componentId:"Example",version:"v3",componentPath:"Example/v3",guidelinePath:"src/app/components/GUIDELINES.md",prompts:["Three.js"],preparedVersion:{operationId:"",sourceVersion:"v2",status:"prepared"}};
 const mock=vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.includes("agent-context"))return Response.json({revision:"r",context:{componentId:"Example",version:new URL(url,"http://local").searchParams.get("version"),prompts:[]}});
  if(url.includes("/versions/prepare?"))return Response.json({nextVersion:"v3"});
  if(url.endsWith("/message")){
   const body=JSON.parse(String(init?.body));
   if(body.versionAction)prepared.preparedVersion.operationId=body.versionAction.operationId;
   state.busy=true;state.preparedVersion={componentId:"Example",version:"v3",operationId:prepared.preparedVersion.operationId,context:prepared};
   return Response.json({ok:true,context:prepared});
  }
  if(url.endsWith("/interrupt")){state.busy=false;return Response.json({ok:true});}
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();
 act(()=>window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{componentId:"Example",version:"v2"}})));
 setMessage("Create menu ");await user.click(await screen.findByRole("button",{name:"v3"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 await user.click(await screen.findByRole("button",{name:"Остановить"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeInTheDocument());
 setMessage("Add search");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 const messages=mock.mock.calls.filter(([url])=>url.endsWith("/message")).map(([,init])=>JSON.parse(String(init?.body)));
 expect(messages).toHaveLength(2);
 expect(messages[1].context).toMatchObject({componentId:"Example",version:"v3",prompts:["Three.js"]});
 expect(messages[1].versionAction).toBeUndefined();
 expect(getVersionOverrides().Example).toBeUndefined();
});

it("restores the stopped version when the general chat opens without a selected component",async()=>{
 const context={componentId:"Example",version:"v3",componentPath:"Example/v3",guidelinePath:"src/app/components/GUIDELINES.md",prompts:["Three.js"],preparedVersion:{operationId:"paused",sourceVersion:"v2",status:"prepared"}};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[],preparedVersion:{operationId:"paused",componentId:"Example",version:"v3",context}};
 const mock=vi.fn(async(url:string)=>{
  if(url.includes("agent-context"))return Response.json({revision:"r",context:{componentId:"Example",version:"v3",prompts:[]}});
  if(url.includes("/versions/prepare?"))return Response.json({nextVersion:"v4"});
  if(url.endsWith("/message"))return Response.json({ok:true,context});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();
 await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 setMessage("Continue with gold light");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Отправить"})).toBeEnabled());
 await user.click(screen.getByRole("button",{name:"Отправить"}));
 await waitFor(()=>expect(mock.mock.calls.some(([url])=>url.endsWith("/message"))).toBe(true));
 const body=JSON.parse(String((mock.mock.calls.find(([url])=>url.endsWith("/message")) as unknown as [string,RequestInit])[1].body));
 expect(body.context).toMatchObject({componentId:"Example",version:"v3",preparedVersion:{operationId:"paused"},prompts:["Three.js"]});
 expect(body.versionAction).toBeUndefined();
});

it('offers the empty scroll scene template for a selected component and expands it on submission', async () => {
 const state = {threadId:'t', connected:true, busy:false, messages:[], activities:[], approvals:[]};
 const mock = vi.fn(async (url:string, init?:RequestInit) => {
  if (url.includes('agent-context')) return Response.json({revision:'r', context:{componentId:'Example', version:'v1', prompts:[]}});
  if (url.includes('/versions/prepare?')) return Response.json({nextVersion:'v2'});
  return Response.json(state);
 });
 vi.stubGlobal('fetch', mock); render(<AgentChat />);
 act(() => window.dispatchEvent(new CustomEvent('mitoderm-agent-open', {detail:{componentId:'Example', version:'v1'}})));
 const user = userEvent.setup();
 await user.click(await screen.findByRole('button', {name:'Пустая сцена для скролла'}));
 await waitFor(() => expect(screen.getByRole('button', {name:'Отправить'})).toBeEnabled());
 await user.click(screen.getByRole('button', {name:'Отправить'}));
 await waitFor(() => expect(mock.mock.calls.some(([url]) => url.endsWith('/message'))).toBe(true));
 const call = mock.mock.calls.find(([url]) => url.endsWith('/message')) as unknown as [string, RequestInit];
 const body = JSON.parse(String(call[1].body));
 expect(body.text).toContain('OBJECT_STANDARD.md');
 expect(body.text).toContain('scene.json');
 expect(body.text).toContain('замени содержимое');
 expect(body.context.componentPath).toBe('Example/v1');
});

it("saves a dropped video in Images and inserts its chip",async()=>{
 const source={id:"image_video",name:"ocean",description:"",mime:"video/mp4",size:4};
 const state={threadId:"t",connected:true,busy:false,messages:[],activities:[],approvals:[]};
 const mock=vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith("/images")&&init?.method==="POST")return Response.json({source});
  if(url.endsWith("/images")||url.endsWith("/figma/sources"))return Response.json({sources:[]});
  return Response.json(state);
 });
 vi.stubGlobal("fetch",mock);render(<AgentChat/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
 const composer=screen.getByRole("textbox",{name:"Запрос Codex"}).closest("form")!;
 fireEvent.drop(composer,{dataTransfer:{types:["Files"],files:[new File(["video"],"ocean.mp4",{type:"video/mp4"})]}});
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Запрос Codex"}).querySelector('[data-template-key="image_video"]')).toHaveTextContent("ocean"));
 expect(mock.mock.calls.some(([url,init])=>url.endsWith("/images")&&init?.method==="POST")).toBe(true);
});

it('opens a deletion warning in the chat while preserving an existing draft', async () => {
 render(<AgentChat />);
 const user = userEvent.setup();
 await user.click(screen.getByRole('button',{name:'Открыть чат Codex'}));
 setMessage('Мой вопрос');
 await user.click(screen.getByRole('button',{name:'Figma'}));
 act(() => window.dispatchEvent(new CustomEvent('mitoderm-agent-open',{detail:{warningDraft:'Ошибка удаления: ссылка в Component.css\nЧто это значит?'}})));
 expect(screen.getByRole('textbox',{name:'Запрос Codex'})).toHaveTextContent('Мой вопрос');
 expect(screen.getByRole('textbox',{name:'Запрос Codex'})).toHaveTextContent('Ошибка удаления: ссылка в Component.css');
 expect(screen.getByRole('textbox',{name:'Запрос Codex'})).toHaveTextContent('Что это значит?');
});
