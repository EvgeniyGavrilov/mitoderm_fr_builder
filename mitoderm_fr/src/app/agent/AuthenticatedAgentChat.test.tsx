import { act, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AuthenticatedAgentChat } from "./AuthenticatedAgentChat";
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";

it("hides the widget and makes no agent requests before login", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<AuthenticatedAgentChat />);
  expect(screen.queryByRole("button", { name: "Открыть чат Codex" })).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it("shows the widget after verified login and removes it when authorization is lost", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  render(<AuthenticatedAgentChat />);
  localStorage.setItem(TOKEN_KEY, "jwt");
  await act(async () => { await checkEditPermission(); });
  expect(screen.getByRole("button", { name: "Открыть чат Codex" })).toBeInTheDocument();
  act(() => clearToken());
  expect(screen.queryByRole("button", { name: "Открыть чат Codex" })).toBeNull();
});

it("checks the saved token before restoring the widget", async () => {
  localStorage.setItem(TOKEN_KEY, "jwt");
  let finish!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })));
  render(<AuthenticatedAgentChat />);
  expect(screen.queryByRole("button")).toBeNull();
  await act(async () => { finish(new Response(JSON.stringify({ canEdit: true }))); });
  expect(screen.getByRole("button", { name: "Открыть чат Codex" })).toBeInTheDocument();
});

it("rejects an expired saved token", async () => {
  localStorage.setItem(TOKEN_KEY, "expired");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
  render(<AuthenticatedAgentChat />);
  await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull());
  expect(screen.queryByRole("button")).toBeNull();
});

it("ignores a successful check if the user logged out while waiting", async () => {
  localStorage.setItem(TOKEN_KEY, "jwt");
  let finish!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })));
  render(<AuthenticatedAgentChat />);
  act(() => clearToken());
  await act(async () => { finish(new Response(JSON.stringify({ canEdit: true }))); });
  expect(screen.queryByRole("button")).toBeNull();
});

it("does not erase a newer token when an old request returns 401", async () => {
  localStorage.setItem(TOKEN_KEY, "old");
  let finish!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })));
  render(<AuthenticatedAgentChat />);
  localStorage.setItem(TOKEN_KEY, "new");
  await act(async () => { finish(new Response("", { status: 401 })); });
  expect(localStorage.getItem(TOKEN_KEY)).toBe("new");
  expect(screen.queryByRole("button")).toBeNull();
});
