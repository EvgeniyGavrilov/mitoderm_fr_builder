import { useSyncExternalStore } from "react";
import { identityRecommendations, subscribeIdentities } from "../config/identityCatalog";
const configuredVersions = identityRecommendations();

let currentVersions: Record<string, string> = { ...configuredVersions };
let metadataRevision = 0;
let previews: Record<string, string> = {};
const listeners = new Set<() => void>();

export function getVersionOverrides(): Record<string, string> {
  return { ...previews };
}

export function getVersionSnapshot(): string {
  return JSON.stringify({ defaults: currentVersions, overrides: previews, metadataRevision });
}

export function getDefaultVersion(id: string, snapshot = getVersionSnapshot()): string {
  return JSON.parse(snapshot).defaults[id];
}

export function readVersions(snapshot = getVersionSnapshot()): Record<string, string> {
  const { defaults, overrides } = JSON.parse(snapshot);
  return { ...defaults, ...overrides };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() {
  for (const listener of listeners) listener();
}

export function useVersionSnapshot() {
  return useSyncExternalStore(subscribe, getVersionSnapshot, () => JSON.stringify({ defaults: currentVersions, overrides: {} }));
}

/** Temporary preview only. Reloading the page restores the JSON defaults. */
export function setComponentVersion(id: string, version: string | null) {
  if (version === null) delete previews[id];
  else previews[id] = version;
  notify();
}

export function selectVersion<T>(id: string, versions: Record<string, T>, snapshot = getVersionSnapshot()) {
  const { defaults, overrides } = JSON.parse(snapshot);
  const configured = defaults[id];
  if (typeof configured !== "string" || !Object.hasOwn(versions, configured)) {
    throw new Error(`Invalid default version for ${id} in identity.json: ${String(configured)}`);
  }
  const requested = overrides[id];
  const version = requested && Object.hasOwn(versions, requested) ? requested : configured;
  return { version, value: versions[version] };
}

/** Apply only a server-confirmed save; do not depend on receiving a Vite HMR event. */
export function acceptSavedVersion(id: string, version: string) {
  currentVersions = { ...currentVersions, [id]: version };
  // Keep unrelated component previews and any newer selection intact.
  if (previews[id] === version) delete previews[id];
  notify();
}

/** File updates are authoritative, including saving an already-current default. */
export function applyVersionConfig(next: Record<string, string>) {
  currentVersions = { ...next };
  previews = {};
  notify();
}

subscribeIdentities(() => {
  currentVersions = identityRecommendations();
  metadataRevision++;
  notify();
});
