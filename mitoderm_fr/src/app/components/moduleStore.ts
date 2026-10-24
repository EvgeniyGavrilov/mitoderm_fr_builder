import { createElement, useSyncExternalStore, type ComponentType } from "react";
import type { Dictionary } from "@i18n/dictionary";

export type ComponentModule = { Component?: ComponentType<any> & { getVersions?: () => string[]; getVersion?: (version: string) => { Component: ComponentType<any>; dictionary?: Dictionary } | undefined }; [name: string]: unknown };

/** Стабильные фасады позволяют обновлять импорт реализации, сохраняя приложение и чат. */
export class ComponentModuleStore {
  readonly registry: Record<string, ComponentType<any> | undefined> = {};
  private modules: Record<string, ComponentModule> = {};
  private revision = 0;
  private identities: Record<string, string> = {};
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  snapshot = () => this.revision;

  update(identities: Record<string, string>, modules: Record<string, ComponentModule>) {
    this.modules = modules;
    this.identities = identities;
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

  /** Метаданные читаются только при рендере, после завершения циклических импортов. */
  catalog(defaults: Record<string, string>) {
    return Object.entries(this.identities).flatMap(([id, path]) => {
      const module = this.modules[path];
      if (!module) return [];
      const legacy = Object.keys(module).find(name => /^get(?:.*)Versions$/.test(name));
      const getVersions = module.Component?.getVersions ?? (legacy ? module[legacy] as (() => string[]) : undefined);
      const versions = getVersions?.() ?? [];
      if (!versions.length) return [];
      const number = (version: string) => Number(version?.slice(1)) || 0;
      const recommended = defaults[id];
      const nearest = [...versions].sort((a, b) => Math.abs(number(a) - number(recommended)) - Math.abs(number(b) - number(recommended)) || number(a) - number(b))[0];
      return [{ id, versions, defaultVersion: versions.includes(recommended) ? recommended : nearest }];
    }).sort((a, b) => a.id.localeCompare(b.id));
  }

  version(id: string, version: string) {
    return this.modules[this.identities[id]]?.Component?.getVersion?.(version);
  }

  dictionary(): Dictionary {
    return Object.assign({}, ...Object.values(this.modules).map(module => {
      const name = Object.keys(module).find(key => /^get(?:.*)Dictionary$/.test(key));
      return name ? (module[name] as () => Dictionary)() : {};
    }));
  }
}
