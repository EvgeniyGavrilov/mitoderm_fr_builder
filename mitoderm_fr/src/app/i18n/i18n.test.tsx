import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { L, LanguageProvider, useLang, type Lang } from "@i18n/i18n";
import { getDictionary } from "@i18n/dictionaries";
import { renderWithLanguage } from "@test/renderWithLanguage";

const dictionary = getDictionary();

it("creates translations without changing text or whitespace", () => {
  expect(L(" English ", "Русский", "עברית")).toEqual({
    en: " English ", ru: "Русский", he: "עברית",
  });
});

it.each(["en", "ru", "he"] as const)("rejects empty or missing %s translations", (lang) => {
  for (const invalid of ["", " \n\t", undefined]) {
    const entry = { en: "English", ru: "Русский", he: "עברית", [lang]: invalid };
    // Exercise malformed runtime input that TypeScript callers cannot omit.
    expect(() => L(entry.en as string, entry.ru as string, entry.he as string))
      .toThrow(`Missing or empty translation: ${lang}`);
  }
});

function TranslationProbe() {
  const { t, tr, lang, dir } = useLang();
  return <>
    <p>{t("nav.collection")}</p>
    <p>{tr({ en: "English data", ru: "Русские данные", he: "נתונים בעברית" })}</p>
    <output>{lang}:{dir}</output>
  </>;
}

it("updates dictionary text, localized data, document direction and persisted language without remounting", async () => {
  const view = renderWithLanguage(<TranslationProbe />);
  const labels = { en: "English data", ru: "Русские данные", he: "נתונים בעברית" };
  for (const lang of ["en", "ru", "he", "en"] as Lang[]) {
    await view.switchLanguage(lang);
    expect(screen.getByText(dictionary["nav.collection"][lang])).toBeInTheDocument();
    expect(screen.getByText(labels[lang])).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(lang + ":" + (lang === "he" ? "rtl" : "ltr"));
    expect(document.documentElement).toHaveAttribute("lang", lang);
    expect(document.documentElement).toHaveAttribute("dir", lang === "he" ? "rtl" : "ltr");
    expect(localStorage.getItem("mitoderm-lang")).toBe(lang);
  }
  await view.switchLanguage("he");
  view.unmount();
  // Mount directly without seeding storage: restore the language selected above.
  render(<LanguageProvider><TranslationProbe /></LanguageProvider>);
  expect(screen.getByText(labels.he)).toBeInTheDocument();
  expect(document.documentElement).toHaveAttribute("dir", "rtl");
});

it("falls back to English for an unsupported saved language", () => {
  localStorage.setItem("mitoderm-lang", "unknown");
  render(<LanguageProvider><TranslationProbe /></LanguageProvider>);
  expect(screen.getByText("English data")).toBeInTheDocument();
  expect(document.documentElement).toHaveAttribute("lang", "en");
});
