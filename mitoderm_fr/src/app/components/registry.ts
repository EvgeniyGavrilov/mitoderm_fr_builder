import { ComponentModuleStore, type ComponentModule } from "./moduleStore";

const identities = import.meta.glob<{id: string}>("./*/identity.json", { eager: true, import: "default" });
const modules = import.meta.glob<ComponentModule>("./*/index.ts", { eager: true });

// HMR сохраняет сам реестр: новые реализации не пересоздают Root и открытый чат.
const store: ComponentModuleStore = import.meta.hot?.data?.store ?? new ComponentModuleStore();
store.update(Object.fromEntries(Object.entries(identities).map(([path, identity]) => [identity.id, path.replace("identity.json", "index.ts")])), modules);
export const componentRegistry = store.registry;
export function getComponentDictionary() { return store.dictionary(); }
if (import.meta.hot?.data) {
  import.meta.hot.data.store = store;
  import.meta.hot.accept();
}
