import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { it, expect } from "vitest";
import { translationKeys } from "@test/translationKeys";

// Every application component/page gets a sibling test, including components
// that only receive translated props. Generic UI primitives are outside this inventory.
const sources = import.meta.glob<string>([
  "../app/components/**/*.tsx", "../app/pages/**/*.tsx",
  "!../app/**/*.test.tsx", "!../app/components/ui/**",
], { eager: true, query: "?raw", import: "default" });
const inventory = Object.entries(sources).map(([path, source]) => ({
  path, source, keys: translationKeys(source),
}));

it("finds application components and pages for translation coverage", () => {
  expect(inventory.length).toBeGreaterThan(0);
});

it.each(inventory)("$path: has its own test and runtime language coverage", ({ path, keys }) => {
  const testPath = fileURLToPath(new URL(path.replace(/\.tsx$/, ".test.tsx"), import.meta.url));
  expect(existsSync(testPath), "Missing isolated test: " + testPath).toBe(true);
  if (keys.length) {
    const testSource = readFileSync(testPath, "utf8");
    const registered = testSource.includes("translationChecks(");
    const manualLanguageChecks = /\.switchLanguage\(|languageCycle\(/.test(testSource);
    expect(registered || manualLanguageChecks, "Register translationChecks or assert real language switches in " + testPath).toBe(true);
    if (registered) expect(testSource).toContain(path.split("/").pop() + "?raw");
  }
});
