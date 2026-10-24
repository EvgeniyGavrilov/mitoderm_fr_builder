import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { FOOTER_COMPONENT_ID } from "@components/Footer";
import { VersionControl } from "./VersionControl";
import { applyVersionConfig, getDefaultVersion, getVersionOverrides, setComponentVersion } from "./versions";
import configuredVersions from "./component-versions.json";

function setup() {
  applyVersionConfig({ ...configuredVersions, Footer: "v1" });
  return renderWithLanguage(<VersionControl componentId={FOOTER_COMPONENT_ID} versions={["v1", "v2", "v3"]} />);
}

it("shows confirmation only for a different version and posts the component key and selection once", async () => {
  let resolve!: (response: Response) => void;
  const fetchMock = vi.fn(() => new Promise<Response>(done => { resolve = done; }));
  vi.stubGlobal("fetch", fetchMock);
  const view = setup();
  const selector = screen.getByRole("combobox", { name: "Component version: Footer" });
  expect(screen.queryByRole("button", { name: "Confirm version: Footer" })).toBeNull();
  expect(view.target.querySelector(".version-confirm-button")).toBeNull();
  expect(view.target.querySelector(".version-tools-feedback")).toBeNull();
  await view.user.selectOptions(selector, "v2");
  const confirm = screen.getByRole("button", { name: "Confirm version: Footer" });
  expect(selector.nextElementSibling).toBe(confirm.parentElement);
  expect(confirm.parentElement).toHaveClass("version-tools-feedback");
  await view.user.click(confirm);
  expect(confirm).toBeDisabled();
  expect(confirm).toHaveTextContent(/^Confirm$/);
  expect(confirm).toHaveClass("version-confirm-button--loading");
  expect(confirm).toHaveAttribute("aria-busy", "true");
  expect(selector).toBeDisabled();
  fireEvent.click(confirm);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith("/ui-builder/component-version", {
    method: "PATCH",
    headers: expect.any(Headers),
    redirect: "error",
    body: JSON.stringify({ component: FOOTER_COMPONENT_ID, version: "v2" }),
  });
  await act(async () => { resolve(Response.json({component:FOOTER_COMPONENT_ID,version:"v2"})); });
  expect(confirm).toBeDisabled();
  expect(confirm).toHaveTextContent(/^Confirm$/);
  expect(confirm).toHaveClass("version-confirm-button--loading");
  expect(getDefaultVersion(FOOTER_COMPONENT_ID)).toBe("v2");
  expect(getVersionOverrides()).toEqual({});
  expect(selector).toHaveValue("v2");
  expect(confirm).toBeInTheDocument();
  expect(confirm).toBeDisabled();
  await waitFor(() => expect(confirm).toHaveClass("version-confirm-button--exiting"));
  expect(confirm).toHaveClass("version-confirm-button--loading");
  await waitFor(() => expect(screen.queryByRole("button", { name: "Confirm version: Footer" })).toBeNull());
});

it.each(["http", "network"])("unlocks confirmation after a %s error and allows retry", async (failure) => {
  const fetchMock = vi.fn();
  if (failure === "http") fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
  else fetchMock.mockRejectedValueOnce(new TypeError("Network error"));
  fetchMock.mockResolvedValueOnce(Response.json({component:FOOTER_COMPONENT_ID,version:"v3"}));
  vi.stubGlobal("fetch", fetchMock);
  const view = setup();
  await view.user.selectOptions(screen.getByRole("combobox"), "v3");
  const confirm = screen.getByRole("button", { name: "Confirm version: Footer" });
  await view.user.click(confirm);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not save");
  expect(confirm).toBeEnabled();
  await view.user.click(confirm);
  await waitFor(() => expect(confirm).toBeDisabled());
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).toBeNull();
  await view.user.selectOptions(screen.getByRole("combobox"), "v3");
  await waitFor(() => expect(screen.queryByRole("button", { name: "Confirm version: Footer" })).toBeNull(), { timeout: 2000 });
});

it("does not accept a successful HTTP response with the wrong saved selection",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json({component:FOOTER_COMPONENT_ID,version:"v1"})));
 const view=setup();await view.user.selectOptions(screen.getByRole("combobox"),"v2");
 await view.user.click(screen.getByRole("button",{name:"Confirm version: Footer"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Could not save");
 expect(getDefaultVersion(FOOTER_COMPONENT_ID)).toBe("v1");expect(screen.getByRole("button",{name:"Confirm version: Footer"})).toBeEnabled();
});
it("preserves previews for other components when confirming without HMR",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json({component:FOOTER_COMPONENT_ID,version:"v2"})));
 const view=setup();act(()=>setComponentVersion("Other","v9"));
 await view.user.selectOptions(screen.getByRole("combobox"),"v2");await view.user.click(screen.getByRole("button",{name:"Confirm version: Footer"}));
 await waitFor(()=>expect(getDefaultVersion(FOOTER_COMPONENT_ID)).toBe("v2"));expect(getVersionOverrides()).toEqual({Other:"v9"});
});

it("confirms a placement without changing the global recommendation",async()=>{
 const {ComponentPlacementProvider}=await import("./ComponentPlacement");
 applyVersionConfig({...configuredVersions,Footer:"v1"});
 const fetchMock=vi.fn(async()=>Response.json({component:"Footer",version:"v3"}));
 vi.stubGlobal("fetch",fetchMock);
 const value={sourceFile:"src/app/pages/Test/v1/Page/components-list.json",blockKey:"footer",componentId:"Footer",version:"v2"};
 const view=renderWithLanguage(<ComponentPlacementProvider value={value}><VersionControl componentId="Footer" versions={["v1","v2","v3"]}/></ComponentPlacementProvider>);
 const version=screen.getByRole("combobox",{name:"Component version"});
 expect(version).toHaveValue("v2");
 await waitFor(()=>expect(version).toBeEnabled());
 expect(screen.queryByRole("button",{name:"Confirm"})).toBeNull();
 await view.user.selectOptions(version,"v3");
 expect(getVersionOverrides()).toEqual({});
 await view.user.click(screen.getByRole("button",{name:"Confirm"}));
 await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(1));
 expect(fetchMock.mock.calls[0][0]).toBe("/ui-builder/components/placements/version");
 const call=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
 expect(JSON.parse(String(call[1].body))).toMatchObject({componentId:"Footer",version:"v3",placement:{sourceFile:value.sourceFile,blockKey:"footer",expectedVersion:"v2"}});
 expect(getDefaultVersion("Footer")).toBe("v1");
});
