// Здесь проверяем механику редактора; реальный вход проверяется в auth/LoginOverlay.test.tsx.
vi.mock("../auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));
import { applyVersionConfig } from "./versions";
import configuredVersions from "./component-versions.json";
import { createRef, StrictMode } from "react";
import { createPortal } from "react-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { motion } from "motion/react";
import { Link, useLocation } from "react-router";
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";
import { Footer } from "@components/Footer";
import { Button } from "@components/ui/button";
import { Table, TableBody, TableCell, TableRow } from "@components/ui/table";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { EditableText } from "./EditableText";
import { createVersionedComponent } from "./VersionedComponent";
import { setComponentVersion } from "./versions";

beforeEach(async () => {
  applyVersionConfig({ ...configuredVersions, Sample: "v1", LinkedText: "v1" });
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
  await checkEditPermission();
});

afterEach(() => {
  clearToken();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function developerMode() { vi.stubEnv("MODE", "versions"); vi.stubEnv("DEV", true); }
function highlight(node: HTMLElement) {
  fireEvent.doubleClick(node);
}

it("resolves the translation key and highlights one occurrence without affecting identical keys", async () => {
  developerMode();
  const view = renderWithLanguage(<><EditableText translationKey="footer.privacy" /><EditableText translationKey="footer.privacy" /></>);
  const [one, two] = view.component.getAllByText("Privacy");
  expect(screen.queryByRole("button", { name: /^Highlight text:/ })).toBeNull();
  highlight(one);
  expect(one).toHaveClass("editable-text--active");
  expect(two).not.toHaveClass("editable-text--active");
  expect(localStorage.getItem("mitoderm-component-versions")).toBeNull();
  await view.switchLanguage("ru");
  expect(one).toHaveTextContent("Конфиденциальность");
  expect(one).toHaveClass("editable-text--active");
  await view.switchLanguage("he");
  expect(one).toHaveTextContent("פרטיות");
});

it("preserves the element, Motion props, classes, inline styles, refs and original events", () => {
  developerMode();
  const ref = createRef<HTMLElement>();
  const onPointerEnter = vi.fn();
  const view = renderWithLanguage(<EditableText as={motion.h2} ref={ref} initial={false}
    translationKey="footer.company" className="existing-title" style={{ fontSize: "32px", color: "red" }} onPointerEnter={onPointerEnter} />);
  const heading = view.component.getByRole("heading");
  const parent = heading.parentElement;
  fireEvent.pointerEnter(heading);
  highlight(heading);
  expect(ref.current).toBe(heading);
  expect(heading.tagName).toBe("H2");
  expect(heading.parentElement).toBe(parent);
  expect(heading).toHaveClass("existing-title", "editable-text--active");
  expect(heading).toHaveStyle({ fontSize: "32px", color: "rgb(255, 0, 0)" });
  expect(onPointerEnter).toHaveBeenCalledOnce();
});

it("never shows an icon on hover or focus", () => {
  developerMode();
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  const node = view.component.getByText("Company");
  fireEvent.pointerEnter(node);
  fireEvent.focus(node);
  expect(document.querySelector(".text-edit-button")).toBeNull();
  expect(node).not.toHaveClass("editable-text--active");
});

it.each(["Escape", "Enter"])("clears the active text with %s even when focus is elsewhere", (key) => {
  developerMode();
  const view = renderWithLanguage(<><EditableText>One</EditableText><input aria-label="Other field" /></>);
  const node = view.component.getByText("One");
  highlight(node);
  view.component.getByRole("textbox").focus();
  fireEvent.keyDown(view.component.getByRole("textbox"), { key });
  expect(node).not.toHaveClass("editable-text--active");
});

it("switches the single selection between roots and portals and ignores inactive unmounts", () => {
  developerMode();
  const first = render(<StrictMode><EditableText>One</EditableText></StrictMode>);
  const second = render(createPortal(<EditableText>Two</EditableText>, document.body));
  highlight(screen.getByText("One"));
  highlight(screen.getByText("Two"));
  expect(screen.getByText("One")).not.toHaveClass("editable-text--active");
  expect(document.querySelectorAll(".editable-text--active")).toHaveLength(1);
  first.unmount();
  expect(screen.getByText("Two")).toHaveClass("editable-text--active");
  second.unmount();
  const key = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });
  window.dispatchEvent(key);
  expect(key.defaultPrevented).toBe(false);
});

it("honors the existing double-click handler and ignores IME confirmation", () => {
  developerMode();
  const handler = vi.fn((event) => event.preventDefault());
  const view = render(<><EditableText onDoubleClick={handler}>Blocked</EditableText><EditableText>Allowed</EditableText></>);
  highlight(view.getByText("Blocked"));
  expect(handler).toHaveBeenCalledOnce();
  expect(view.getByText("Blocked")).not.toHaveClass("editable-text--active");
  highlight(view.getByText("Allowed"));
  fireEvent.keyDown(document, { key: "Enter", isComposing: true });
  expect(view.getByText("Allowed")).toHaveClass("editable-text--active");
});

it.each(["v1", "v2", "v3"])("edits Footer %s text locally while retaining its version selector", async (version) => {
  developerMode();
  setComponentVersion("Footer", version);
  const view = renderWithLanguage(<Footer />);
  expect(screen.queryByRole("button", { name: /Edit text blocks: Footer/ })).toBeNull();
  const tagline = view.component.getByText(/Advanced exosome/);
  highlight(tagline);
  expect(view.target.querySelectorAll(".editable-text--active")).toHaveLength(1);
  fireEvent.pointerMove(view.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await view.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), version === "v1" ? "v2" : "v1");
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Finish highlighting text:/ })).toBeNull();
});

it("preserves asChild/table semantics and highlights text in another portal", () => {
  developerMode();
  const view = renderWithLanguage(<>
    <Button asChild><a href="#details">Details</a></Button>
    <Table><TableBody><TableRow><TableCell>Cell text</TableCell></TableRow></TableBody></Table>
    {createPortal(<EditableText translationKey="footer.company" />, document.body)}
  </>);
  const link = view.component.getByText("Details");
  highlight(link);
  expect(link.tagName).toBe("A");
  expect(link.querySelector("button")).toBeNull();
  fireEvent.keyDown(document, { key: "Enter" });
  fireEvent.pointerLeave(link);
  const cell = view.component.getByText("Cell text");
  highlight(cell);
  expect(cell).toHaveClass("editable-text--active");
  expect(cell.parentElement?.tagName).toBe("TR");
  highlight(screen.getByText("Company", { selector: '[data-editable-text="true"]' }));
  expect(screen.getByText("Company", { selector: '[data-editable-text="true"]' })).toHaveClass("editable-text--active");
});

it("highlights compound text once and resolves localized data values", () => {
  developerMode();
  const view = renderWithLanguage(<EditableText as="p">Title: <EditableText localized={{ en: "Skin", ru: "Кожа", he: "עור" }} /></EditableText>);
  const outer = view.target.querySelector("p")!;
  expect(outer.querySelector("[data-editable-text]")).toBeNull();
  highlight(outer);
  expect(view.target.querySelectorAll(".editable-text--active")).toHaveLength(1);
  expect(outer).toHaveTextContent("Title: Skin");
});

it.each([{ dev: true, mode: "development" }, { dev: false, mode: "versions" }])("does not add editing affordances in $mode with DEV=$dev", ({ dev, mode }) => {
  clearToken();
  vi.stubEnv("DEV", dev); vi.stubEnv("MODE", mode);
  const view = renderWithLanguage(<EditableText as="h2" translationKey="footer.company" className="title" />);
  const node = view.component.getByRole("heading");
  expect(node).toHaveClass("title");
  expect(node).not.toHaveAttribute("tabindex");
  expect(node).not.toHaveAttribute("data-editable-text");
  fireEvent.pointerEnter(node);
  fireEvent.doubleClick(node);
  expect(node).not.toHaveClass("editable-text--active");
  expect(screen.queryByRole("button", { name: /^Highlight text:/ })).toBeNull();
});

it("lets the wrapper disable text tools independently of the version selector", () => {
  developerMode();
  const Sample = () => <EditableText translationKey="footer.company" />;
  const Component = createVersionedComponent("Sample", () => ({ v1: { Component: Sample } }), { showEditControl: false });
  const view = renderWithLanguage(<Component />);
  fireEvent.pointerMove(view.component.getByText("Company"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(screen.getByRole("combobox", { name: "Component version: Sample" })).toBeInTheDocument();
  expect(view.component.getByText("Company")).not.toHaveAttribute("data-editable-text");
});

it("forwards native value and ref without interpreting them as translated content", () => {
  developerMode();
  const ref = createRef<HTMLElement>();
  const view = renderWithLanguage(<EditableText as="button" value="submit-value" ref={ref}>Submit</EditableText>);
  const node = view.component.getByRole("button", { name: "Submit" });
  expect(node).toHaveAttribute("value", "submit-value");
  expect(ref.current).toBe(node);
  highlight(node);
  expect(node).toHaveTextContent("Submit");
});

it("keeps plain UI primitives usable outside LanguageProvider", () => {
  developerMode();
  render(<Button>Standalone button</Button>);
  const node = screen.getByRole("button", { name: "Standalone button" });
  highlight(node);
  expect(node).toHaveClass("editable-text--active");
});

it("blocks linked text only during inspection and restores navigation after closing", async () => {
  developerMode();
  function Path() { return <output data-testid="location">{useLocation().pathname}</output>; }
  function Content() { return <Link to="/privacy"><EditableText translationKey="footer.privacy" /></Link>; }
  const Wrapped = createVersionedComponent("LinkedText", () => ({ v1: { Component: Content } }));
  const view = renderWithLanguage(<><Wrapped /><Path /></>);
  const text = view.component.getByText("Privacy");
  fireEvent.pointerMove(text, { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  fireEvent.keyUp(window, { key: "Control" });
  await view.user.dblClick(text);
  expect(text).toHaveClass("editable-text--active");
  expect(view.component.getByTestId("location")).toHaveTextContent("/");
  expect(view.component.getByTestId("location").textContent).toBe("/");
  await view.user.click(screen.getByRole("button", { name: "Close version selection: LinkedText" }));
  await view.user.click(text);
  expect(view.component.getByTestId("location").textContent).toBe("/privacy");
});

it.each(["v1", "v2", "v3"])("clears editor selection and lingering link focus in Footer %s", async (version) => {
  developerMode();
  setComponentVersion("Footer", version);
  const view = renderWithLanguage(<Footer />);
  const links = view.target.querySelectorAll<HTMLElement>('a[data-editable-text="true"]');
  expect(links.length).toBeGreaterThan(1);
  const [first, second] = links;
  await view.user.dblClick(first);
  expect(first).toHaveClass("editable-text--active");
  expect(screen.getByLabelText("English")).toHaveFocus();
  await view.user.keyboard("{Escape}");
  expect(first).not.toHaveClass("editable-text--active");
  expect(first).not.toHaveAttribute("data-text-selected");
  expect(first).not.toHaveFocus();
  await view.user.click(second);
  expect(second).toHaveFocus();
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
  await view.user.keyboard("{Escape}");
  expect(second).not.toHaveFocus();
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
  await view.user.dblClick(second);
  expect(second).toHaveClass("editable-text--active");
  expect(screen.getByLabelText("English")).toHaveFocus();
  await view.user.keyboard("{Enter}");
  expect(second).toHaveClass("editable-text--active");
  await view.user.keyboard("{Escape}");
  expect(second).not.toHaveFocus();
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
});

it.each(["v1", "v2", "v3"])("Escape clears both selected text and a subsequently clicked link in Footer %s", async (version) => {
  developerMode();
  setComponentVersion("Footer", version);
  const view = renderWithLanguage(<Footer />);
  const [first, second] = view.target.querySelectorAll<HTMLElement>('a[data-editable-text="true"]');
  await view.user.dblClick(first);
  await view.user.click(second);
  expect(first).toHaveClass("editable-text--active");
  expect(second).toHaveFocus();
  expect(second).not.toHaveClass("editable-text--active");
  await view.user.keyboard("{Escape}");
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
  expect(view.target.querySelector('[data-text-selected="true"]')).toBeNull();
  expect(first).not.toHaveFocus();
  expect(second).not.toHaveFocus();
});

it("Escape preserves focus in an unrelated input when clearing a text selection", async () => {
  developerMode();
  const view = renderWithLanguage(<><EditableText>Selected text</EditableText><input aria-label="Draft" defaultValue="Keep this" /></>);
  await view.user.dblClick(view.component.getByText("Selected text"));
  const input = view.component.getByRole("textbox");
  await view.user.click(input);
  await view.user.keyboard("{Escape}");
  expect(input).toHaveFocus();
  expect(input).toHaveValue("Keep this");
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
});

 it.each([false, true])("navigates on a single click outside inspection (nested link: %s)", async (nested) => {
  developerMode();
  function Path() { return <output data-testid="path">{useLocation().pathname}</output>; }
  const view = renderWithLanguage(<>{nested
    ? <Link to="/privacy"><EditableText>Navigate</EditableText></Link>
    : <EditableText as={Link} to="/privacy">Navigate</EditableText>}<Path /></>);
  await view.user.click(view.component.getByText("Navigate"));
  expect(view.component.getByTestId("path").textContent).toBe("/privacy");
});
