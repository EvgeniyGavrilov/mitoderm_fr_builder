import { expect, it } from "vitest";
import { createRequestContext } from "./RequestContext";
it("does not guess a missing version or construct unsafe paths", () => {
  expect(createRequestContext({ componentId: "Footer" }).componentPath).toBeNull();
  expect(createRequestContext({ componentId: "../Footer", version: "v4" }).componentPath).toBeNull();
});
it("keeps insertion context distinct from an existing component version", () => {
  const builder = { sourceFile: "src/app/pages/Home/v1/Home/components-list.json", collection: "pageBlocks", afterKey: "trust", beforeKey: "cta" };
  expect(createRequestContext({ builder })).toMatchObject({ componentId: null, version: null, componentPath: null, placement: builder, prompts: [] });
});
