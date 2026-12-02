import { describe, expect, it } from "vitest";
import { LANGS } from "@i18n/i18n";
import { getDictionary } from "@i18n/dictionaries";
import type { Dictionary } from "@i18n/dictionary";
import { products, productLines } from "@data/products";
import { specialists, professions, countries } from "@data/specialists";
import { articles } from "@data/articles";
import { events, pastEvents } from "@data/events";
import { legalDocs } from "@data/legal";
import { dataDictionary } from "./dataTranslations";
import { beforeAfterDictionary } from "@components/ui/BeforeAfter";

const dictionary = getDictionary();

const modules = import.meta.glob<Record<string, Dictionary>>([
  "../components/**/*.dict.ts", "../pages/**/*.dict.ts", "../components/**/*.dict.ts",
], { eager: true });
const components = import.meta.glob([
  "../components/**/*.tsx", "../pages/**/*.tsx", "../components/**/*.tsx", "!../**/*.test.tsx",
]);
const activeModules = import.meta.glob<Record<string, unknown>>([
  "../components/*/index.ts", "../pages/*/index.ts", "../components/*/index.ts",
], { eager: true });

describe("translation completeness", () => {
  it("registers every component dictionary without duplicate keys", () => {
    const keys = new Set<string>();
    expect(Object.keys(modules).length).toBeGreaterThan(0);
    for (const [path, module] of Object.entries(activeModules)) {
      const dictionaries = Object.entries(module).filter(([name]) => name === "getDictionary" || (name.startsWith("get") && name.endsWith("Dictionary")));
      for (const [, getActiveDictionary] of dictionaries) {
        const activeDictionary = (getActiveDictionary as () => Dictionary)();
        expect(Object.values(modules).some((module) => Object.values(module).includes(activeDictionary as Dictionary)), path).toBe(true);
        for (const [key, entry] of Object.entries(activeDictionary as Dictionary)) {
          expect(keys.has(key), "Duplicate translation key: " + key).toBe(false);
          keys.add(key);
          expect(dictionary[key as keyof typeof dictionary], path + ": " + key).toEqual(entry);
        }
      }
    }
    for (const [key, entry] of Object.entries(dataDictionary)) {
      expect(keys.has(key), "Duplicate data translation key: " + key).toBe(false);
      keys.add(key);
      expect(dictionary[key as keyof typeof dictionary]).toEqual(entry);
    }
    for (const [key, entry] of Object.entries(beforeAfterDictionary)) {
      expect(keys.has(key), "Duplicate UI translation key: " + key).toBe(false);
      keys.add(key);
      expect(dictionary[key as keyof typeof dictionary]).toEqual(entry);
    }
    expect([...keys].sort()).toEqual(Object.keys(dictionary).sort());
  });

  it("every dictionary version has a sibling component and complete translations", () => {
    for (const [path, module] of Object.entries(modules)) {
      expect(components[path.replace(/\.dict\.ts$/, ".tsx")], path).toBeDefined();
      expect(Object.values(module), path).toHaveLength(1);
      for (const entry of Object.values(Object.values(module)[0])) {
        for (const { code } of LANGS) {
          expect(entry[code], path + ": " + code).toBeTypeOf("string");
          expect(entry[code].trim(), path + ": " + code).not.toBe("");
        }
      }
    }
  });

  it.each(LANGS)("every dictionary key has a nonempty $code translation", ({ code }) => {
    for (const [key, entry] of Object.entries(dictionary)) {
      expect(entry[code], key + "." + code).toBeTypeOf("string");
      expect(entry[code].trim(), key + "." + code).not.toBe("");
    }
  });

  const datasets = { products, productLines, specialists, professions, countries, articles, events, pastEvents, legalDocs };
  it.each(Object.entries(datasets))("%s localized fields cover every language", (name, data) => {
    let localizedCount = 0;

    function check(value: unknown, path: string) {
      if (!value || typeof value !== "object") return;
      const record = value as Record<string, unknown>;
      if (LANGS.some(({ code }) => Object.hasOwn(record, code))) {
        localizedCount++;
        expect(record.translationKey, path).toBeTypeOf("string");
        const entry = dictionary[record.translationKey as keyof typeof dictionary];
        expect(entry, path).toBeDefined();
        for (const { code } of LANGS) {
          expect(entry[code], path).toBe(record[code]);
          expect(record[code], path + "." + code).toBeTypeOf("string");
          expect((record[code] as string).trim(), path + "." + code).not.toBe("");
        }
      } else {
        for (const [key, child] of Object.entries(record)) check(child, path + "." + key);
      }
    }
    check(data, name);
    expect(localizedCount).toBeGreaterThan(0);
  });
});
