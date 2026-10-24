import { useSyncExternalStore } from "react";
import { useVersionSnapshot } from "@app/versioning/versions";
import { ComponentModuleStore, type ComponentModule } from "./moduleStore";

const identities = import.meta.glob<{id: string}>("./*/identity.json", { eager: true, import: "default" });
const modules = import.meta.glob<ComponentModule>("./*/index.ts", { eager: true });

// HMR сохраняет сам реестр: новые реализации не пересоздают Root и открытый чат.
const store: ComponentModuleStore = import.meta.hot?.data?.store ?? new ComponentModuleStore();
// При обновлении класса сохраняем его данные и подписчиков, обновляя методы.
Object.setPrototypeOf(store, ComponentModuleStore.prototype);
store.update(Object.fromEntries(Object.entries(identities).map(([path, identity]) => [identity.id, path.replace("identity.json", "index.ts")])), modules);
export const componentRegistry = store.registry;
export function useComponentCatalog() {
  const snapshot = useVersionSnapshot();
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return store.catalog(JSON.parse(snapshot).defaults);
}
export function getComponentVersion(id: string, version: string) { return store.version(id, version); }
export function getComponentDictionary() { return store.dictionary(); }
if (import.meta.hot?.data) {
  import.meta.hot.data.store = store;
  import.meta.hot.accept();
}
