import { it, expect } from "vitest";
import { translationKeys } from "@test/translationKeys";

it("finds keys in arrays, object maps, direct calls and both conditional branches", () => {
  const source = `
    const links = [{ key: "footer.privacy" }, { key: "footer.terms" }];
    const labels = { close: "cats.close" };
    function Component() { return <button>{t(open ? "cats.close" : "cats.open")}{t("nav.collection")}</button>; }
  `;
  expect(translationKeys(source)).toEqual(["cats.close", "cats.open", "footer.privacy", "footer.terms", "nav.collection"]);
});

it("does not count comments as exercised or required keys", () => {
  expect(translationKeys('// t("footer.privacy");\nconst text = "Plain text";')).toEqual([]);
});

it("keeps unknown literal keys so missing dictionary entries cannot evade the contract", () => {
  expect(translationKeys('const links = [{ key: "newnamespace.missing" }]; t("missing");'))
    .toEqual(["missing", "newnamespace.missing"]);
});

it("expands the dynamic technology family instead of ignoring computed keys", () => {
  const keys = translationKeys('const key = `tech.${group}.${suffix}`;');
  expect(keys).toContain("tech.face.1.title");
  expect(keys).toContain("tech.biospicules.3.body");
  expect(keys.length).toBeGreaterThan(30);
});

it("rejects a computed key family that matches no dictionary entries", () => {
  expect(() => translationKeys('const key = `unknownfamily.${suffix}`;')).toThrow("Unresolved translation template");
});
