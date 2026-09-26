import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AgentChat, type AgentState } from "./AgentChat";

it("connects, submits messages, renders replies, and interrupts a running turn", async () => {
  let state: AgentState = { threadId: "", connected: false, busy: false, messages: [], approvals: [], activities: [] };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.endsWith("/connect")) state = { ...state, connected: true, threadId: "thread" };
    if (url.endsWith("/message")) state = { ...state, busy: true, messages: [{ id: "u", role: "user", text: body.text }, { id: "a", role: "assistant", text: "Изучаю Footer" }], activities: ["Read Footer.tsx"] };
    if (url.endsWith("/interrupt")) state = { ...state, busy: false };
    return new Response(JSON.stringify(url.endsWith("/state") ? state : { ok: true }));
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<AgentChat />);
  await user.click(screen.getByRole("button", { name: "Открыть чат Codex" }));
  await user.click(screen.getByRole("button", { name: "Подключить Codex" }));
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
