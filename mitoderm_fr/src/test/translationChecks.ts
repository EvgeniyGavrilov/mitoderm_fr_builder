import { afterAll, expect } from "vitest";
import { within } from "@testing-library/react";
import { getDictionary } from "@i18n/dictionaries";
import type { DictKey } from "@i18n/dictionary";
import { LANGS, type Lang, type Localized } from "@i18n/i18n";
import { translationKeys } from "@test/translationKeys";
import type { renderWithLanguage } from "@test/renderWithLanguage";

export type LanguageView = ReturnType<typeof renderWithLanguage>;

/** Registered per component file. A key counts only after a DOM assertion passes.
 * afterAll checks the union of that file's scenarios for every supported language.
 */
export function translationChecks(name: string, source: string) {
  const required = translationKeys(source);
  const checked = new Set<string>();
  const previousText = new WeakMap<HTMLElement, Map<DictKey, string>>();
  function record(key: DictKey, lang: Lang, assertion: (text: string) => void) {
    // Version previews may select a different dictionary after module initialization.
    const dictionary = getDictionary();
    expect(dictionary[key], name + ": unknown dictionary key " + key).toBeDefined();
    assertion(dictionary[key][lang]);
    checked.add(key + ":" + lang);
  }
  afterAll(() => {
    const missing = required.flatMap((key) => LANGS
      .filter(({ code }) => !checked.has(key + ":" + code))
      .map(({ code }) => key + ":" + code));
    expect(missing, name + ": keys without successful DOM checks in every language").toEqual([]);
  });
  return {
    text(target: HTMLElement, lang: Lang, keys: readonly DictKey[]) {
      const previous = previousText.get(target) ?? new Map<DictKey, string>();
      previousText.set(target, previous);
      for (const key of keys) record(key, lang, (text) => {
        expect(target, key).toHaveTextContent(text);
        const oldText = previous.get(key);
        if (oldText && oldText !== text && !text.includes(oldText)) {
          expect(target, key + ": stale translation").not.toHaveTextContent(oldText);
        }
        previous.set(key, text);
      });
    },
    role(target: HTMLElement, lang: Lang, key: DictKey, role: "link" | "button" | "dialog" | "slider" | "heading" | "navigation", href?: string, count?: number) {
      record(key, lang, (text) => {
        const elements = within(target).getAllByRole(role, { name: text});
        expect(elements.length, key).toBeGreaterThan(0);
        if (count !== undefined) expect(elements, key).toHaveLength(count);
        for (const element of elements) {
          expect(element).toBeInTheDocument();
          if (href) expect(element, key).toHaveAttribute("href", href);
        }
      });
    },
    placeholder(target: HTMLElement, lang: Lang, key: DictKey) {
      record(key, lang, (text) => expect(within(target).getByPlaceholderText(text)).toHaveAttribute("placeholder", text));
    },
    alt(target: HTMLElement, lang: Lang, key: DictKey) {
      record(key, lang, (text) => expect(within(target).getByAltText(text)).toHaveAttribute("alt", text));
    },
    meta(lang: Lang, key: DictKey) {
      record(key, lang, (text) => expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", text));
    },
  };
}

/** Run the same assertions after real switches, without remounting the component. */
export async function languageCycle(view: LanguageView, check: (lang: Lang) => void | Promise<void>) {
  for (const lang of ["en", "ru", "he", "en"] as Lang[]) {
    await view.switchLanguage(lang);
    expect(document.documentElement).toHaveAttribute("lang", lang);
    expect(document.documentElement).toHaveAttribute("dir", lang === "he" ? "rtl" : "ltr");
    await check(lang);
  }
}

export function expectLocalized(target: HTMLElement, lang: Lang, values: Localized[]) {
  for (const value of values) expect(target).toHaveTextContent(value[lang]);
}
