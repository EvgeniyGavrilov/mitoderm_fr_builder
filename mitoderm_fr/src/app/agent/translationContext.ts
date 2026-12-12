import type { Lang, Localized } from "@i18n/i18n";

export type TranslationAgentContext = {
  id: string;
  key: string;
  targetLanguage: Lang;
  values: Localized;
};

export function translationPrompt(context: TranslationAgentContext) {
  const target = context.targetLanguage.toUpperCase();
  const key = context.key || "localized text without a key";
  return `Помоги с переводом на ${target} для ключа «${key}». Поле translation.values содержит текущие EN/RU/HE-значения, включая несохранённые правки. Используй их как полный смысловой контекст, сохрани терминологию и предложи точный вариант перевода. Не изменяй файлы и не сохраняй перевод автоматически.`;
}
