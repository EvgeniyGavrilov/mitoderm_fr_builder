import { createElement, useSyncExternalStore, type ComponentType } from "react";
import type { Dictionary } from "@i18n/dictionary";

export type ComponentModule = { Component?: ComponentType<any>; [name: string]: unknown };

/** Стабильные фасады позволяют обновлять импорт реализации, сохраняя приложение и чат. */
export class ComponentModuleStore {
  readonly registry: Record<string, ComponentType<any> | undefined> = {};
  private modules: Record<string, ComponentModule> = {};
  private revision = 0;
  private listeners = new Set<() => void>();
  private subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private snapshot = () => this.revision;

  update(identities: Record<string, string>, modules: Record<string, ComponentModule>) {
    this.modules = modules;
    for (const [id, path] of Object.entries(identities)) {
      if (this.registry[id]) continue;
      // Не читаем Component до рендера: словари и i18n образуют цикл импортов.
      const store = this;
      this.registry[id] = function RegisteredComponent(props: Record<string, unknown>) {
        useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
        const Component = store.modules[path]?.Component;
        return Component ? createElement(Component, props) : null;
      };
    }
    for (const id of Object.keys(this.registry)) if (!(id in identities)) delete this.registry[id];
    this.revision++;
    for (const listener of this.listeners) listener();
  }

  dictionary(): Dictionary {
    return Object.assign({}, ...Object.values(this.modules).map(module => {
      const name = Object.keys(module).find(key => /^get(?:.*)Dictionary$/.test(key));
      return name ? (module[name] as () => Dictionary)() : {};
    }));
  }
}
