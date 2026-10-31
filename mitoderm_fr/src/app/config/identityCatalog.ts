export interface VersionIdentity {
  id: string;
  kind: "page" | "component";
  recommendedVersion: string;
  versions: string[];
  nextVersionNumber?: number;
}
const modules = import.meta.glob<VersionIdentity>([
  "../components/*/identity.json", "../pages/*/identity.json",
], { eager: true, import: "default" });

// Сохраняем подписчиков при HMR; обновление JSON не размонтирует чат.
const state: { identities: VersionIdentity[]; listeners: Set<() => void> } =
  import.meta.hot?.data?.identityState ?? { identities: [], listeners: new Set() };
state.identities = Object.values(modules);
export function identityRecommendations(): Record<string, string> {
  return Object.fromEntries(state.identities.map(identity => [identity.id, identity.recommendedVersion]));
}
export function getVersionIdentity(id: string): VersionIdentity | undefined {
  return state.identities.find(identity => identity.id === id);
}
export function subscribeIdentities(listener: () => void) {
  state.listeners.add(listener);
  return () => { state.listeners.delete(listener); };
}
if (import.meta.hot?.data) {
  import.meta.hot.data.identityState = state;
  import.meta.hot.accept();
  for (const listener of state.listeners) listener();
}
