import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductDetail } from "@pages/ProductDetail";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";

vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => true }));
vi.mock("@app/auth/access", () => ({ requestEditAccess: (callback: () => void) => callback() }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("creates through the page marker using ProductDetail's file and exact neighbours", async () => {
 vi.stubEnv("DEV", true);
 vi.stubEnv("MODE", "versions");
 const fetch = vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify(
  init?.method === "POST" ? { componentId: "component_new" } : { revision: "current-revision" },
 )));
 vi.stubGlobal("fetch", fetch);
 renderWithLanguage(<ProductDetail />, { route: "/product/" + products[0].id, path: "/product/:id" });
 fireEvent.keyDown(window, {key:"Control"});
 fireEvent.mouseEnter(screen.getByRole("button", {name:"Add block after Product overview"}));
 await act(async () => { fireEvent.keyDown(window,{key:"e",code:"KeyE",ctrlKey:true}); });
 await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
 const sourceFile = "src/app/pages/ProductDetail/v1/ProductDetail/components-list.json";
 expect(fetch.mock.calls[0][0]).toBe("/ui-builder/component-builder?sourceFile="+encodeURIComponent(sourceFile));
 expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toMatchObject({
  sourceFile, expectedRevision:"current-revision", placement:{afterKey:"overview",beforeKey:"highlights"},
 });
});
