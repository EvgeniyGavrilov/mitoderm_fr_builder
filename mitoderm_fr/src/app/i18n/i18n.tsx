import { ComponentDictionaryContext } from "./componentDictionary";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useVersionSnapshot } from "@app/versioning/versions";
import { getDictionary } from "@i18n/dictionaries";
import type { DictKey } from "@i18n/dictionary";
import { translated, useReviewDocument } from './review/store';

export type Lang = "en" | "ru" | "he";

/** A string available in every supported language. */
export type Localized = Record<Lang, string>;

export { L } from "./localized";

export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: "en", label: "English", short: "EN" },
  { code: "ru", label: "Русский", short: "RU" },
  { code: "he", label: "עברית", short: "HE" },
];

type Ctx = {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (l: Lang) => void;
  /** Translate a UI dictionary key. */
  t: (key: DictKey) => string;
  /** Resolve a localized data field. */
  tr: (value: Localized) => string;
  original: (key: DictKey) => Localized | undefined;
};

// i18n is also imported by dictionaries and version registries. During HMR,
// old providers and refreshed consumers can temporarily coexist. Keep the
// context identity stable so they still communicate through the same object.
const LanguageContext: React.Context<Ctx | null> =
  import.meta.hot?.data?.languageContext ?? createContext<Ctx | null>(null);

if (import.meta.hot?.data) {
  import.meta.hot.data.languageContext = LanguageContext;
}

const STORAGE_KEY = "mitoderm-lang";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { entries } = useReviewDocument();
  const versions = useVersionSnapshot();
  const dictionary = useMemo(getDictionary, [versions]);
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = (typeof localStorage !== "undefined" && localStorage.getItem(STORAGE_KEY)) as Lang | null;
    return saved && LANGS.some((l) => l.code === saved) ? saved : "en";
  });

  const dir = lang === "he" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const original = useCallback((key: DictKey) => dictionary[key], [dictionary]);
  const t = useCallback((key: DictKey) => translated(key, dictionary[key], lang, entries), [dictionary, lang, entries]);
  const tr = useCallback((value: Localized) => {
    const key = value && "translationKey" in value ? value.translationKey : undefined;
    if (typeof key === "string" && Object.hasOwn(dictionary, key)) return t(key as DictKey);
    return translated('', value, lang, entries);
  }, [dictionary, lang, t, entries]);

  const ctx = useMemo<Ctx>(() => ({ lang, dir, setLang, t, tr, original }), [lang, dir, setLang, t, tr, original]);

  return <LanguageContext.Provider value={ctx}>{children}</LanguageContext.Provider>;
}

/** For reusable UI that may render plain text outside the application provider. */
export function useOptionalLang() {
  const { entries } = useReviewDocument();
  const language = useContext(LanguageContext);
  const local = useContext(ComponentDictionaryContext);
  return useMemo(() => {
    if (!language || !local) return language;
    const original = (key: DictKey) => local[key] ?? language.original(key);
    const t = (key: DictKey) => local[key] ? translated(key, local[key], language.lang, entries) : language.t(key);
    const tr = (value: Localized) => {
      const key = value && "translationKey" in value ? value.translationKey : undefined;
      return typeof key === "string" && key in local ? t(key) : language.tr(value);
    };
    return { ...language, t, tr, original };
  }, [language, local, entries]);
}

export function useLang() {
  const ctx = useOptionalLang();
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}
