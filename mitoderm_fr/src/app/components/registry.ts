import type { ComponentType } from "react";
import type { Dictionary } from "@i18n/dictionary";

type ComponentModule = {
  Component?: ComponentType<any>;
  [name: string]: unknown;
};
// Метаданные определяют ID независимо от исторического имени экспорта.
const identities = import.meta.glob<{id: string}>("./*/identity.json", { eager: true, import: "default" });
const modules = import.meta.glob<ComponentModule>("./*/index.ts", { eager: true });

// Создаём только свойства-getter: читать живые экспорты модулей при загрузке
// нельзя из-за цикла component → i18n → dictionaries → registry → component.
// Home обратится к реализации во время рендера, после инициализации модулей.
export const componentRegistry = Object.defineProperties({}, Object.fromEntries(
  Object.entries(identities).map(([path, identity]) => [
    identity.id, {
      enumerable: true,
      get: () => modules[path.replace("identity.json", "index.ts")]?.Component,
    },
  ]),
)) as Record<string, ComponentType<any> | undefined>;

// Ленивый вызов предотвращает чтение словарей до инициализации i18n.
export function getComponentDictionary(): Dictionary {
  return Object.assign({}, ...Object.values(modules).map(module => {
    const name = Object.keys(module).find(name => /^get(?:.*)Dictionary$/.test(name));
    const getter = name ? module[name] as (() => Dictionary) | undefined : undefined;
    return getter?.() ?? {};
  }));
}
