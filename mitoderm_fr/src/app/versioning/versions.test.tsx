import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { identityRecommendations } from "../config/identityCatalog";
const configuredVersions = identityRecommendations();
import { applyVersionConfig, selectVersion, setComponentVersion, useVersionSnapshot } from "./versions";

beforeEach(() => {
  act(() => applyVersionConfig({ ...configuredVersions, Footer: "v4" }));
});

function Preview() {
  const snapshot = useVersionSnapshot();
  return <p>{selectVersion("Footer", { v1: "First", v2: "Second", v3: "Third", v4: "Fourth" }, snapshot).value}</p>;
}

afterEach(() => {
  act(() => applyVersionConfig(configuredVersions));
  vi.restoreAllMocks();
});

it("applies JSON updates to mounted consumers and discards previews", () => {
  setComponentVersion("Footer", "v3");
  render(<Preview />);
  expect(screen.getByText("Third")).toBeInTheDocument();
  act(() => applyVersionConfig({ ...configuredVersions, Footer: "v2" }));
  expect(screen.getByText("Second")).toBeInTheDocument();
});

it("resets a preview even when the saved default has not changed", () => {
  setComponentVersion("Footer", "v3");
  applyVersionConfig({ ...configuredVersions, Footer: "v4" });
  expect(selectVersion("Footer", { v1: 1, v2: 2, v3: 3, v4: 4 }).version).toBe("v4");
});

it("returns to the JSON default and reports invalid configuration without a hardcoded fallback", () => {
  applyVersionConfig({ ...configuredVersions, Footer: "v2" });
  setComponentVersion("Footer", "v3");
  setComponentVersion("Footer", null);
  expect(selectVersion("Footer", { v1: 1, v2: 2, v3: 3 }).value).toBe(2);
  applyVersionConfig({ ...configuredVersions, Footer: "missing" });
  expect(() => selectVersion("Footer", { v1: 1 })).toThrow(/identity.json/);
  applyVersionConfig({});
  expect(() => selectVersion("Footer", { v1: 1 })).toThrow(/identity.json/);
});

it("never reads or writes browser storage for versions", () => {
  const read = vi.spyOn(Storage.prototype, "getItem");
  const write = vi.spyOn(Storage.prototype, "setItem");
  setComponentVersion("Footer", "v2");
  applyVersionConfig({ ...configuredVersions, Footer: "v4" });
  selectVersion("Footer", { v1: 1, v2: 2, v3: 3, v4: 4 });
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
});

it("starts a fresh module from JSON, ignoring both legacy storage and the previous preview", async () => {
  localStorage.setItem("mitoderm-component-versions", '{"Footer":"v3"}');
  setComponentVersion("Footer", "v2");
  vi.resetModules();
  const fresh = await import("./versions");
  expect(fresh.selectVersion("Footer", { v1: 1, v2: 2, v3: 3, v4: 4 }).version).toBe(configuredVersions.Footer);
  expect(fresh.getVersionOverrides()).toEqual({});
});
