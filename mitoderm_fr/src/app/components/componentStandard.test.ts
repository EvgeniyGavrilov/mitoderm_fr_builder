import { expect, it } from "vitest";
import { LineHeader, LineFootnote, ProductShowcase } from "./ProductShowcase";

type VersionModule = { Component: unknown; LineHeader?: unknown; LineFootnote?: unknown };
type Facade = { Component: { getVersions(): string[]; getVersion(version: string): { Component: unknown; dictionary: unknown } } };
const manifests = import.meta.glob<{ version: string; entry: string }>("./*/v*/version.json", { eager: true, import: "default" });
const implementations = import.meta.glob<VersionModule>("./*/v*/Component.tsx", { eager: true });
const dictionaries = import.meta.glob<{ dictionary: unknown }>("./*/v*/Component.dict.ts", { eager: true });
const identities = import.meta.glob<{ id: string; versions: string[] }>("./*/identity.json", { eager: true, import: "default" });
const facades = import.meta.glob<Facade>("./*/index.ts", { eager: true });

it.each(Object.entries(manifests))("%s has the standard entry and dictionary exports, including drafts", (file, manifest) => {
  const folder = file.replace("version.json", "");
  expect(manifest.entry).toBe("Component.tsx");
  expect(implementations[folder + "Component.tsx"]?.Component).toBeTypeOf("function");
  expect(dictionaries[folder + "Component.dict.ts"]?.dictionary).toBeTypeOf("object");
});

it.each(Object.entries(identities))("%s exposes exactly the published versions with their matching implementation and dictionary", (file, identity) => {
  const folder = file.replace("identity.json", "");
  const facade = facades[folder + "index.ts"].Component;
  expect([...facade.getVersions()].sort()).toEqual([...identity.versions].sort());
  for (const version of identity.versions) {
    expect(facade.getVersion(version).Component).toBe(implementations[`${folder}${version}/Component.tsx`].Component);
    expect(facade.getVersion(version).dictionary).toBe(dictionaries[`${folder}${version}/Component.dict.ts`].dictionary);
  }
});

it("keeps ProductShowcase's public parts attached to the selected implementation", () => {
  for (const version of ProductShowcase.getVersions()) {
    const entry = ProductShowcase.getVersion(version);
    const implementation = implementations[`./ProductShowcase/${version}/Component.tsx`];
    expect(LineHeader.getVersion(version).Component).toBe(implementation.LineHeader);
    expect(LineFootnote.getVersion(version).Component).toBe(implementation.LineFootnote);
    expect(LineHeader.getVersion(version).dictionary).toBe(entry.dictionary);
    expect(LineFootnote.getVersion(version).dictionary).toBe(entry.dictionary);
  }
});
