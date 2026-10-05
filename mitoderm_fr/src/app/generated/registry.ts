import type { ComponentType } from "react";
import type { Dictionary } from "@i18n/dictionary";

// Vite обнаруживает новые папки; ручные импорты в Home не нужны.
type GeneratedModule = {
  COMPONENT_ID: string;
  Component: ComponentType<any>;
  getDictionary: () => Dictionary;
};
const modules = import.meta.glob<GeneratedModule>("./*/index.ts", { eager: true });
export const generatedComponents = Object.fromEntries(
  Object.values(modules).map(module => [module.COMPONENT_ID, module.Component]),
);
export function getGeneratedDictionary(): Dictionary {
  return Object.assign({}, ...Object.values(modules).map(module => module.getDictionary()));
}
