import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { VersionControlOverlay } from "../VersionControlOverlay";
import { ComponentBuilder } from "../ComponentBuilder";
import { buildComponentPrompt } from "./context";

const state = vi.hoisted(() => ({ authenticated: true }));
vi.mock("../../auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => state.authenticated }));
vi.mock("../../auth/access", () => ({ requestEditAccess: (callback: () => void) => callback() }));
afterEach(() => { vi.unstubAllEnvs(); state.authenticated = true; });
const placement = { sourceFile: "src/app/pages/Home/v1/Home.tsx", collection: "pageBlocks", after: "hero", before: "spotlight" };

it("sends exact anchors and the selected rule to chat", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const listener = vi.fn();
  window.addEventListener("mitoderm-agent-open", listener);
  render(<ComponentBuilder {...placement} />);
  fireEvent.keyDown(window, { key: "Control" });
  fireEvent.click(screen.getByRole("button", { name: /Add block/ }));
  fireEvent.click(screen.getByRole("button", { name: /Full-width/ }));
  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener.mock.calls[0][0].detail.builder).toMatchObject({
    sourceFile: placement.sourceFile, collection: "pageBlocks", afterKey: "hero", beforeKey: "spotlight", rule: { id: "section" },
  });
  window.removeEventListener("mitoderm-agent-open", listener);
});

it("hides markers when logged out and on the public site", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  state.authenticated = false;
  const view = render(<ComponentBuilder {...placement} />);
  fireEvent.keyDown(window, { key: "Control" });
  expect(view.container).toBeEmptyDOMElement();
  state.authenticated = true;
  vi.stubEnv("DEV", false);
  view.rerender(<ComponentBuilder {...placement} />);
  expect(view.container).toBeEmptyDOMElement();
});

it("includes the required guide and unambiguous end boundary in the prompt", () => {
  const prompt = buildComponentPrompt({ sourceFile: placement.sourceFile, collection: "pageBlocks", afterKey: "cta", beforeKey: null });
  expect(prompt).toContain("ComponentBuilder/README.md");
  expect(prompt).toContain('"beforeKey": null');
  expect(prompt).toContain("component-versions.json");
});

it.each(["src/app/pages/ProductDetail/v2/components-list.json", "src/app/components/Layout/v3/content/components-list.json"])("creates a section in the explicit target %s", async (sourceFile) => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify(
    init?.method === "POST" ? { componentId: "component_test" } : { revision: "revision-test" },
  )));
  vi.stubGlobal("fetch", fetch);
  render(<ComponentBuilder {...placement} sourceFile={sourceFile} />);
  fireEvent.keyDown(window, { key: "Control" });
  fireEvent.mouseEnter(screen.getByRole("button", { name: /Add block/ }));
  await act(async () => { fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true }); });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(String(fetch.mock.calls[0][0])).toContain(`sourceFile=${encodeURIComponent(sourceFile)}`);
  expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toMatchObject({
    sourceFile, expectedRevision: "revision-test",
    placement: { afterKey: "hero", beforeKey: "spotlight" },
  });
  vi.unstubAllGlobals();
});

it("places the insertion control above body overlays outside isolated page layers", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const view = render(<div style={{ isolation: "isolate" }}><ComponentBuilder {...placement} /></div>);
  fireEvent.keyDown(window, { key: "Control" });
  const layer = screen.getByRole("button", { name: /Add block/ }).closest("[data-component-builder]")!;
  expect(layer.parentElement).toBe(document.body);
  expect(Number((layer as HTMLElement).style.zIndex)).toBeGreaterThan(70);
  expect(view.container.querySelector("[data-component-builder-anchor]")).toHaveStyle({ height: "0px" });
});

it.each([false,true])("does not create below an empty component when the builder retains hover (late overlay: %s)", async late => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const bounds = vi.spyOn(HTMLElement.prototype,"getBoundingClientRect").mockReturnValue({x:0,y:0,left:0,top:0,right:600,bottom:120,width:600,height:120,toJSON(){}});
  const empty = <VersionControlOverlay control={<select aria-label="Empty component version"><option>v1</option></select>}><section aria-label="Empty component" /></VersionControlOverlay>;
  const view = render(<>{!late && empty}<ComponentBuilder {...placement}/></>);
  try {
    fireEvent.keyDown(window,{key:"Control"});
    const add=screen.getByRole("button",{name:/Add block/});
    fireEvent.mouseEnter(add);
    // HMR/layout changes can leave the builder's hover state behind the pointer.
    if(late)view.rerender(<>{empty}<ComponentBuilder {...placement}/></>);
    fireEvent.pointerMove(screen.getByRole("region",{name:"Empty component"}),{ctrlKey:true});
    await act(async()=>{fireEvent.keyDown(window,{key:"e",code:"KeyE",ctrlKey:true});});
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox",{name:"Empty component version"})).toBeInTheDocument();
    await act(async()=>{fireEvent.keyDown(window,{key:"e",code:"KeyE",ctrlKey:true});});
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox",{name:"Empty component version"})).toBeInTheDocument();
  } finally {view.unmount();bounds.mockRestore();vi.unstubAllGlobals();}
});
