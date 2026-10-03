// Здесь проверяем механику редактора; реальный вход проверяется в auth/LoginOverlay.test.tsx.
vi.mock("../auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";
import { applyVersionConfig } from "./versions";
import configuredVersions from "./component-versions.json";
import { useState } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { createVersionedComponent } from "./VersionedComponent";
import { EditableInput, EditableTextarea } from "./EditableInput";
import { EditableText } from "./EditableText";
import { CTA } from "@components/CTA";
import { Home } from "@pages/Home";
import { ProductShowcase } from "@components/ProductShowcase";
import { products } from "@data/products";

beforeEach(async () => {
  applyVersionConfig({ ...configuredVersions, Footer: "v3", Form: "v1", Fields: "v1", PageWithoutEditor: "v1" });
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  await checkEditPermission();
  dev();
});

afterEach(() => {
  clearToken();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function dev() { vi.stubEnv("DEV", true); vi.stubEnv("MODE", "versions"); }
function inspect(node: HTMLElement) {
  fireEvent.pointerMove(node, { ctrlKey: true });
  fireEvent.keyDown(window, { code: "KeyE", key: "e", ctrlKey: true });
  fireEvent.keyUp(window, { key: "Control" });
}

it("selects individual product card texts in both mobile and desktop markup without selecting the link", async () => {
  dev();
  const product = products[0];
  const view = renderWithLanguage(<ProductShowcase products={[product]} />);
  const cards = view.target.querySelectorAll<HTMLAnchorElement>(`a[href="/product/${product.id}"]`);
  expect(cards).toHaveLength(2);
  inspect(cards[0]);
  for (const card of cards) {
    expect(card).not.toHaveAttribute("data-editable-text");
    const name = card.querySelector<HTMLElement>("h3")!;
    const tagline = card.querySelector<HTMLElement>("p")!;
    const highlight = card.querySelector<HTMLElement>(".mt-5.flex-col span")!;
    for (const text of [name, tagline, highlight]) {
      expect(text).toHaveAttribute("data-editable-text", "true");
      const content = text.textContent;
      await view.user.dblClick(text.querySelector("span") ?? text);
      expect(text).toHaveClass("editable-text--active");
      expect(card).not.toHaveClass("editable-text--active");
      expect(view.target.querySelectorAll(".editable-text--active")).toHaveLength(1);
      expect(text).toHaveTextContent(content!);
      expect(card).toBeInTheDocument();
    }
  }
});

it("selects text in actual Home blocks, including Motion text, with the page editor disabled", async () => {
  dev();
  const view = renderWithLanguage(<Home />);
  for (const key of ["hero.badge", "philo.quote", "cta.title"]) {
    const text = view.target.querySelector<HTMLElement>(`[data-translation-key="${key}"]`)!;
    expect(text).not.toBeNull();
    inspect(text);
    await view.user.dblClick(text);
    expect(text).toHaveClass("editable-text--active");
    expect(view.target.querySelectorAll(".editable-text--active")).toHaveLength(1);
  }
});

it("freezes form and button actions only while the selected block is being inspected", async () => {
  dev();
  const submit = vi.fn((event) => event.preventDefault());
  const click = vi.fn();
  const down = vi.fn();
  const doubleCapture = vi.fn();
  function Form() {
    const [value, setValue] = useState("original@example.com");
    return <form aria-label="Example form" onSubmit={submit} onDoubleClickCapture={doubleCapture}>
      <EditableInput aria-label="Email" placeholderKey="cta.placeholder" value={value} onChange={(event) => setValue(event.target.value)} />
      <button type="button" onClick={click} onMouseDown={down}>Action</button>
      <EditableText as="button" type="submit" translationKey="cta.button" />
    </form>;
  }
  const Wrapped = createVersionedComponent("Form", () => ({ v1: { Component: Form } }));
  const outside = vi.fn();
  const view = renderWithLanguage(<><Wrapped /><button onClick={outside}>Outside</button></>);
  const form = view.component.getByRole("form") as HTMLFormElement;
  const input = view.component.getByRole("textbox");
  inspect(form);
  expect(input).toHaveAttribute("readonly");
  await view.user.click(view.component.getByRole("button", { name: "Action" }));
  await view.user.click(view.component.getByRole("button", { name: "Request Access" }));
  fireEvent.submit(form);
  act(() => form.requestSubmit());
  expect(click).not.toHaveBeenCalled();
  expect(down).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
  await view.user.type(input, "replacement");
  expect(input).toHaveValue("original@example.com");
  await view.user.dblClick(input);
  expect(doubleCapture).not.toHaveBeenCalled();
  expect(input).toHaveAttribute("data-editable-field", "placeholder");
  expect(input).toHaveAttribute("data-translation-key", "cta.placeholder");
  expect(input).toHaveClass("editable-text--active");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).not.toHaveClass("editable-text--active");
  expect(submit).not.toHaveBeenCalled();
  await view.user.click(view.component.getByRole("button", { name: "Outside" }));
  expect(outside).toHaveBeenCalledOnce();
  await view.user.click(screen.getByRole("button", { name: "Close version selection: Form" }));
  expect(input).not.toHaveAttribute("readonly");
  expect(input).toHaveValue("original@example.com");
  await view.user.click(view.component.getByRole("button", { name: "Action" }));
  expect(click).toHaveBeenCalledOnce();
  fireEvent.submit(form);
  expect(submit).toHaveBeenCalledOnce();
});

it("selects only one placeholder/text, translates placeholders, and restores field editing after close", async () => {
  dev();
  function Fields() { return <section><EditableInput placeholderKey="cta.placeholder" /><EditableTextarea placeholder="Notes" defaultValue="draft" /><EditableText translationKey="cta.title" /></section>; }
  const Wrapped = createVersionedComponent("Fields", () => ({ v1: { Component: Fields } }));
  const view = renderWithLanguage(<Wrapped />);
  const [input, textarea] = view.component.getAllByRole("textbox");
  fireEvent.doubleClick(input);
  expect(input).not.toHaveClass("editable-text--active");
  inspect(input);
  await view.user.dblClick(input);
  expect(input).toHaveClass("editable-text--active");
  await view.switchLanguage("ru");
  expect(input).toHaveAttribute("placeholder", "Ваш рабочий e-mail");
  await view.user.dblClick(textarea);
  expect(input).not.toHaveClass("editable-text--active");
  expect(textarea).toHaveClass("editable-text--active");
  expect(textarea).toHaveValue("draft");
  fireEvent.keyDown(textarea, { key: "Escape" });
  expect(textarea).not.toHaveClass("editable-text--active");
  await view.switchLanguage("en");
  await view.user.dblClick(input);
  await view.user.click(screen.getByRole("button", { name: "Close version selection: Fields" }));
  expect(input).not.toHaveClass("editable-text--active");
  await view.user.type(textarea, " text");
  expect(textarea).toHaveValue("draft text");
});

it("CTA keeps its form visible when double-clicking the submit text or placeholder in inspection", async () => {
  dev();
  const view = renderWithLanguage(<CTA />);
  const input = view.component.getByRole("textbox");
  await view.user.type(input, "user@example.com");
  inspect(input);
  await view.user.dblClick(view.target.querySelector('button[type="submit"]')!);
  expect(view.target.querySelector("form")).toBeInTheDocument();
  await view.user.dblClick(input);
  expect(input).toHaveClass("editable-text--active");
  expect(view.target.querySelectorAll(".editable-text--active")).toHaveLength(1);
  await view.user.click(screen.getByRole("button", { name: "Close version selection: CTA" }));
  await view.user.click(view.target.querySelector('button[type="submit"]')!);
  expect(view.target.querySelector("form")).toBeNull();
});

it("keeps nested component editors independent from a disabled page editor and preserves input state", async () => {
  dev();
  const Page = createVersionedComponent("PageWithoutEditor", () => ({
    v1: { Component: () => <><EditableText>Page text</EditableText><CTA /></> },
  }), { showVersionControl: false, showEditControl: false });
  const view = renderWithLanguage(<Page />);
  expect(view.component.getByText("Page text")).not.toHaveAttribute("data-editable-text");
  const input = view.component.getByRole("textbox");
  await view.user.type(input, "retained@example.com");
  const title = view.target.querySelector('[data-translation-key="cta.title"]')!;
  expect(title).not.toBeNull();
  await view.user.dblClick(title);
  expect(title).toHaveClass("editable-text--active");
  inspect(input);
  expect(view.component.getByRole("textbox")).toBe(input);
  expect(input).toHaveValue("retained@example.com");
  await view.user.dblClick(input);
  expect(input).toHaveClass("editable-text--active");
  expect(title).not.toHaveClass("editable-text--active");
  expect(input).toHaveValue("retained@example.com");
  await view.switchLanguage("ru");
  expect(input).toHaveValue("retained@example.com");
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).not.toHaveClass("editable-text--active");
  await view.switchLanguage("en");
  await view.user.click(screen.getByRole("button", { name: "Close version selection: CTA" }));
  expect(view.component.getByRole("textbox")).toBe(input);
  expect(input).toHaveValue("retained@example.com");
  expect(input).not.toHaveAttribute("readonly");
});
