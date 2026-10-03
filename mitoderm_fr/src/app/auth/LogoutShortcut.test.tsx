import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "./api";
import { LogoutShortcut } from "./LogoutShortcut";

afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

it("sends the JWT before clearing it and ignores repeated keydown", async () => {
  localStorage.setItem(TOKEN_KEY, "test-token");
  const fetch = vi.fn(async (_url: string, options: RequestInit) => {
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer test-token");
    expect(new Headers(options.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(options.body as string)).toEqual({});
    expect(localStorage.getItem(TOKEN_KEY)).toBe("test-token");
    return new Response("{}");
  });
  vi.stubGlobal("fetch", fetch);
  render(<LogoutShortcut />);
  fireEvent.keyDown(window, { ctrlKey: true, key: "q", code: "KeyQ" });
  fireEvent.keyDown(window, { ctrlKey: true, key: "q", code: "KeyQ", repeat: true });
  await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull());
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe("/ui-builder/agent/logout-all");
});

it("keeps the token for retry and reports a failed agent logout", async () => {
  localStorage.setItem(TOKEN_KEY, "test-token");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("Offline", { status: 502 })));
  render(<LogoutShortcut />);
  fireEvent.keyDown(window, { ctrlKey: true, key: "q", code: "KeyQ" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось завершить выход");
  expect(localStorage.getItem(TOKEN_KEY)).toBe("test-token");
});

it("does nothing without a token or without ctrl+q", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<LogoutShortcut />);
  fireEvent.keyDown(window, { ctrlKey: true, key: "q", code: "KeyQ" });
  localStorage.setItem(TOKEN_KEY, "test-token");
  fireEvent.keyDown(window, { key: "a", code: "KeyA" });
  expect(fetch).not.toHaveBeenCalled();
});
