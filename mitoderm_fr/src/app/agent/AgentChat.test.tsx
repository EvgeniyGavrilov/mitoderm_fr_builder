import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AgentChat, type AgentState } from "./AgentChat";

it("connects, submits messages, renders replies, and interrupts a running turn", async () => {
  let state: AgentState = { account: { type: "chatgpt", email: "one@example.com" }, threadId: "thread", connected: true, busy: false, messages: [], approvals: [], activities: [] };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.endsWith("/message")) state = { ...state, busy: true, messages: [{ id: "u", role: "user", text: body.text }, { id: "a", role: "assistant", text: "Изучаю Footer" }], activities: ["Read Footer.tsx"] };
    if (url.endsWith("/interrupt")) state = { ...state, busy: false };
    return new Response(JSON.stringify(url.endsWith("/state") ? state : { ok: true }));
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button", { name: "Открыть чат Codex" }));
  await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
  expect(screen.queryByRole("button", { name: "Подключить Codex" })).toBeNull();
  await user.type(screen.getByRole("textbox", { name: "Запрос Codex" }), "Создай Footer v4");
  await user.click(screen.getByRole("button", { name: "Отправить" }));
  expect(await screen.findByText("Изучаю Footer")).toBeInTheDocument();
  expect(screen.getByRole("textbox")).toHaveValue("");
  await user.click(screen.getByRole("button", { name: "Остановить" }));
  await waitFor(() => expect(screen.queryByText("Codex работает…")).toBeNull());
  expect(fetchMock).toHaveBeenCalledWith("/ui-builder/agent/message", expect.objectContaining({ body: JSON.stringify({ text: "Создай Footer v4" }) }));
});

it("opens from component context and sends explicit approval decisions", async () => {
  const state: AgentState = { threadId: "t", connected: true, busy: true, messages: [], activities: [], approvals: [{ id: "7", method: "item/fileChange/requestApproval", details: { reason: "Write a file" } }] };
  const mock = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("/state") ? state : { ok: true })));
  vi.stubGlobal("fetch", mock);
  const user = userEvent.setup();
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId: "Footer", version: "v3" } })));
  expect(screen.getByRole("textbox")).toHaveValue("Компонент Footer, исходная версия v3. ");
  await user.click(await screen.findByRole("button", { name: "Отклонить" }));
  expect(mock).toHaveBeenCalledWith("/ui-builder/agent/approval", expect.objectContaining({ body: JSON.stringify({ id: "7", decision: "decline" }) }));
});

it("keeps the draft and displays a server error after a failed submission", async () => {
  const state: AgentState = { threadId: "t", connected: true, busy: false, messages: [], activities: [], approvals: [] };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/message") ? new Response("Codex stopped", { status: 502 }) : new Response(JSON.stringify(state))));
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button", { name: "Открыть чат Codex" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Keep my request" } });
  await user.click(screen.getByRole("button", { name: "Отправить" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Codex stopped");
  expect(screen.getByRole("textbox")).toHaveValue("Keep my request");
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
  await user.click(screen.getByRole("button",{name:"Войти в OpenAI"}));
  expect(await screen.findByRole("link",{name:"Открыть вход в OpenAI"})).toHaveAttribute("href","https://auth.openai.com/test");
  // Имитируем успешный callback: следующий polling получит аккаунт.
  state = {...state,connected:true,threadId:"thread",login:undefined,account:{type:"chatgpt",email:"first@example.com"},messages:[{id:"1",role:"assistant",text:"Old account message"}]};
  expect(await screen.findByText("first@example.com")).toBeInTheDocument();
  expect(screen.getByRole("textbox")).toBeEnabled();
  expect(mock.mock.calls.some(([url]) => url.endsWith("/connect"))).toBe(false);
  await user.type(screen.getByRole("textbox"),"Old account draft");
  await user.click(screen.getByRole("button",{name:"Выйти из OpenAI"}));
  expect(await screen.findByRole("button",{name:"Войти в OpenAI"})).toBeInTheDocument();
  expect(screen.queryByText("Old account message")).toBeNull();
  expect(screen.getByRole("textbox")).toHaveValue("");
  state = {...state,account:{type:"chatgpt",email:"second@example.com"}};
  expect(await screen.findByText("second@example.com")).toBeInTheDocument();
  expect(screen.queryByText("first@example.com")).toBeNull();
});

it("disables account switching during an active task", async () => {
  const state: AgentState = {threadId:"t",connected:true,busy:true,messages:[],activities:[],approvals:[],account:{type:"chatgpt",email:"first@example.com"}};
  vi.stubGlobal("fetch",vi.fn(async () => new Response(JSON.stringify(state))));
  render(<AgentChat />);
  fireEvent.click(screen.getByRole("button",{name:"Открыть чат Codex"}));
  expect(await screen.findByRole("button",{name:"Выйти из OpenAI"})).toBeDisabled();
});

it("puts builder instructions and stable insertion anchors into the draft", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ threadId: "", connected: false, busy: false, messages: [], activities: [], approvals: [] }))));
  render(<AgentChat />);
  act(() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { builder: {
    sourceFile: "src/app/pages/Home/v1/Home.tsx", collection: "pageBlocks", afterKey: "hero", beforeKey: "spotlight",
  } } })));
  const draft = screen.getByRole("textbox") as HTMLTextAreaElement;
  expect(draft.value).toContain("ComponentBuilder/README.md");
  expect(draft.value).toContain('"afterKey": "hero"');
  expect(draft.value).toContain('"beforeKey": "spotlight"');
  await act(async () => {});
});
