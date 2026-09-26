import type { Localized } from "./i18n";

/** Pure dictionary helper: no runtime dependency on React or component registries. */
export function L(en: string, ru: string, he: string): Localized {
  const entry = { en, ru, he };
  for (const [lang, text] of Object.entries(entry)) {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error(`Missing or empty translation: ${lang}`);
    }
  }
  return entry;
}
