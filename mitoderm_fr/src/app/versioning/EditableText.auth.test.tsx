import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";
import { EditableText } from "./EditableText";

afterEach(() => {
  act(() => clearToken());
  vi.unstubAllGlobals();
});

it("highlights missing keys only after verified login and removes highlighting on logout", async () => {
  render(<EditableText className="original">Text</EditableText>);
  const text = screen.getByText("Text");
  expect(text).not.toHaveClass("noTranslationKey");
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  expect(text).not.toHaveClass("noTranslationKey");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  await act(async () => { await checkEditPermission(); });
  expect(text).toHaveClass("original", "noTranslationKey");
  // Новый компонент тоже видит уже подтверждённую сессию.
  render(<EditableText>Later</EditableText>);
  expect(screen.getByText("Later")).toHaveClass("noTranslationKey");
  act(() => clearToken());
  expect(text).toHaveClass("original");
  expect(text).not.toHaveClass("noTranslationKey");
  expect(screen.getByText("Later")).not.toHaveClass("noTranslationKey");
});

it("does not highlight text after a rejected token", async () => {
  localStorage.setItem(TOKEN_KEY, "invalid-jwt");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("Unauthorized", { status: 401 })));
  render(<EditableText>Text</EditableText>);
  await act(async () => { await checkEditPermission(); });
  expect(screen.getByText("Text")).not.toHaveClass("noTranslationKey");
});

it("does not activate editing on double click when not authenticated", () => {
  render(<EditableText>Text</EditableText>);
  const text = screen.getByText("Text");
  expect(text).not.toHaveAttribute("data-text-selected");
  text.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  expect(text).not.toHaveAttribute("data-text-selected");
  expect(text).not.toHaveClass("noTranslationKey");
});
