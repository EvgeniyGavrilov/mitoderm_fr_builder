import { Component as RegisteredV2Component } from "./v2/Component";
import { dictionary as RegisteredV2Dictionary } from "./v2/Component.dict";
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";
import { Component as V1 } from "./v1/Component";
import type { Props } from "./v2/Component";
import { dictionary } from "./v1/Component.dict";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({ v1: { Component: V1, dictionary }, v2: { Component: RegisteredV2Component, dictionary: RegisteredV2Dictionary } });
export const Component = createVersionedComponent<Props>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
