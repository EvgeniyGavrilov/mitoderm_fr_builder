import * as identityCatalog from "@app/config/identityCatalog";
import { applyVersionConfig } from "./versions";
import configuredVersions from "./component-versions.json";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { createVersionedComponent } from "./VersionedComponent";
import { setComponentVersion, selectVersion } from "./versions";
import { LanguageProvider, useLang } from "@i18n/i18n";
import * as dictionaries from "@i18n/dictionaries";

beforeEach(() => applyVersionConfig({ ...configuredVersions, Example: "v1", Other: "v1" }));

function First({ label }: { label: string }) {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{label}:v1:{count}</button>;
}
function Second({ label }: { label: string }) { return <p>{label}:v2</p>; }
const versions = () => ({ v1: { Component: First }, v2: { Component: Second } });
const Example = createVersionedComponent<{ label: string }>("Example", versions);
const Other = createVersionedComponent<{ label: string }>("Other", versions);

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it("switches all instances immediately, previews the selection and isolates other components", () => {
  const view = render(<><Example label="one" /><Example label="two" /><Other label="other" /></>);
  fireEvent.click(screen.getByText("other:v1:0"));
  act(() => setComponentVersion("Example", "v2"));
  expect(screen.getByText("one:v2")).toBeInTheDocument();
  expect(screen.getByText("two:v2")).toBeInTheDocument();
  expect(screen.getByText("other:v1:1")).toBeInTheDocument();
  expect(localStorage.getItem("mitoderm-component-versions")).toBeNull();
  view.unmount();
  render(<Example label="restored" />);
  expect(screen.getByText("restored:v2")).toBeInTheDocument();
  act(() => setComponentVersion("Example", null));
  expect(screen.getByText("restored:v1:0")).toBeInTheDocument();
});

it("remounts the implementation when switching versions", () => {
  render(<Example label="one" />);
  fireEvent.click(screen.getByText("one:v1:0"));
  act(() => setComponentVersion("Example", "v2"));
  act(() => setComponentVersion("Example", "v1"));
  expect(screen.getByText("one:v1:0")).toBeInTheDocument();
});

it.each(["broken JSON", "null", "[]", '{"Example":"unknown"}', '{"Example":42}'])("ignores legacy stored selection %s", (saved) => {
  localStorage.setItem("mitoderm-component-versions", saved);
  render(<Example label="fallback" />);
  expect(screen.getByText("fallback:v1:0")).toBeInTheDocument();
});

it("ignores storage events from other tabs", () => {
  render(<Example label="tab" />);
  act(() => {
    localStorage.setItem("mitoderm-component-versions", '{"Example":"v2"}');
    window.dispatchEvent(new StorageEvent("storage", { key: "mitoderm-component-versions" }));
  });
  expect(screen.getByText("tab:v1:0")).toBeInTheDocument();
  act(() => {
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
  });
  expect(screen.getByText("tab:v1:0")).toBeInTheDocument();
});

it("keeps switching operational when storage is unavailable", () => {
  render(<Example label="private" />);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Denied"); });
  act(() => setComponentVersion("Example", "v2"));
  expect(screen.getByText("private:v2")).toBeInTheDocument();
  vi.restoreAllMocks();
  act(() => setComponentVersion("Example", null));
});

it("updates translations with the selected implementation without resetting the language", () => {
  const base = dictionaries.getDictionary();
  vi.spyOn(dictionaries, "getDictionary").mockImplementation(() => ({
    ...base,
    "nav.collection": selectVersion("Example", {
      v1: { en: "First", ru: "Первый", he: "ראשון" },
      v2: { en: "Second", ru: "Второй", he: "שני" },
    }).value,
  }));
  function Label() {
    const { t, setLang } = useLang();
    return <><p>{t("nav.collection")}</p><button onClick={() => setLang("ru")}>RU</button></>;
  }
  render(<LanguageProvider><Example label="translated" /><Label /></LanguageProvider>);
  fireEvent.click(screen.getByText("RU"));
  expect(screen.getByText("Первый")).toBeInTheDocument();
  act(() => setComponentVersion("Example", "v2"));
  expect(screen.getByText("translated:v2")).toBeInTheDocument();
  expect(screen.getByText("Второй")).toBeInTheDocument();
});

it("keeps two saved placements and their previews independent", () => {
  const sourceFile="src/app/pages/Test/v1/components-list.json";
  render(<>
    <Example label="first" __placement={{sourceFile,blockKey:"first",componentId:"Example",version:"v2"}} />
    <Example label="second" __placement={{sourceFile,blockKey:"second",componentId:"Example",version:"v1"}} />
  </>);
  expect(screen.getByText("first:v2")).toBeVisible();
  expect(screen.getByText("second:v1:0")).toBeVisible();
  act(()=>setComponentVersion(`${sourceFile}#second`,"v2"));
  expect(screen.getByText("first:v2")).toBeVisible();
  expect(screen.getByText("second:v2")).toBeVisible();
});

it("uses each placement's own version dictionary", () => {
  function Text(){return <p>{useLang().t("test.local")}</p>;}
  const Local=createVersionedComponent<Record<string,never>>("Example",()=>({
    v1:{Component:Text,dictionary:{"test.local":{en:"one",ru:"один",he:"אחד"}}},
    v2:{Component:Text,dictionary:{"test.local":{en:"two",ru:"два",he:"שניים"}}},
  }));
  render(<LanguageProvider><>
    <Local __placement={{sourceFile:"a",blockKey:"a",componentId:"Example",version:"v1"}}/>
    <Local __placement={{sourceFile:"a",blockKey:"b",componentId:"Example",version:"v2"}}/>
  </></LanguageProvider>);
  expect(screen.getByText("one")).toBeVisible();expect(screen.getByText("two")).toBeVisible();
});

it("refreshes available implementations when the passport publishes a version after its facade", () => {
  const identity = {id:"Example",kind:"component" as const,recommendedVersion:"v1",versions:["v1"],nextVersionNumber:3};
  const original = identityCatalog.getVersionIdentity;
  vi.spyOn(identityCatalog,"getVersionIdentity").mockImplementation(id => id === "Example" ? identity : original(id));
  // Go has already updated the facade and placement; identity.json arrives in a later HMR event.
  render(<Example label="published" __placement={{sourceFile:"page.json",blockKey:"first",componentId:"Example",version:"v2"}}/>);
  expect(screen.getByText("published:v1:0")).toBeInTheDocument();
  act(() => {
    identity.versions = ["v1","v2"];
    // Trigger the same external-store notification used by identity metadata updates.
    applyVersionConfig({...configuredVersions,Example:"v1",Other:"v1",PublicationSignal:"v1"});
  });
  expect(screen.getByText("published:v2")).toBeInTheDocument();
});
