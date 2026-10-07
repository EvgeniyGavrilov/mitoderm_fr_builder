import { expect, it } from "vitest";
import { validateComponentName } from "./name";

it.each([
  ["NewSection", true], ["A1", true], ["component_old", true],
  ["", false], [" ", false], [" Benefits", false], ["badName", false],
  ["New Section", false], ["../Benefits", false], ["New/Section", false],
  ["New_Section", false], ["Секция", false],
  ["A".repeat(64), true], ["A".repeat(65), false],
  ["Footer", false], ["FOOTER", false],
])("validates %s", (name, valid) => {
  expect(validateComponentName("component_old", name, { Footer: "v4", component_old: "v1" }) === null).toBe(valid);
});
it("allows keeping the current registered name", () => {
  expect(validateComponentName("Benefits", "Benefits", { Benefits: "v1" })).toBeNull();
});
