// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V3 from "./v3/useVersion";
// @imports_end
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v3: { Component: V3.Component, dictionary: V3.dictionary },
  // @versions_end
});
export const Component = createVersionedComponent<{ id?: string }>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
