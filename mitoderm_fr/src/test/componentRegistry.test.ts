import { expect, it } from "vitest";
import { componentRegistry, getComponentDictionary } from "../app/components/registry";
import defaults from "../app/versioning/component-versions.json";

const identities = import.meta.glob<{id: string}>("../app/components/*/identity.json", { eager: true, import: "default" });
it("gives every managed component a unique matching folder, implementation and default", () => {
  const ids = Object.values(identities).map(identity => identity.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const [path, { id }] of Object.entries(identities)) {
    expect(path.split("/").at(-2)).toBe(id);
    expect(componentRegistry[id]).toBeTypeOf("function");
    expect(defaults).toHaveProperty(id);
  }
  expect(ids).toContain("Footer");
  expect(ids).toContain("Hero");
});
it("collects existing component dictionaries through the common registry", () => {
  expect(getComponentDictionary()).toHaveProperty("footer.rights");
  expect(getComponentDictionary()).toHaveProperty("cta.title");
});
