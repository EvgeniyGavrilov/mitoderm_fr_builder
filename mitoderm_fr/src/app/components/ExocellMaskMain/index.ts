import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";
import { Component as V1 } from "./v1/Component";
import { Component as V2 } from "./v2/Component";
import { dictionary as dictionaryV2 } from "./v2/Component.dict";
import { dictionary } from "./v1/Component.dict";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({ v1: { Component: V1, dictionary }, v2: { Component: V2, dictionary: dictionaryV2 } });
export const Component = createVersionedComponent<Record<string, never>>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
