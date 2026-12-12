// @imports_start
// @imports_end
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";
import { type Props } from "./{{firstVersion}}/Component";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({
  // @versions_start
  // @versions_end
});
export const Component = createVersionedComponent<Props>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }

export type { Props } from "./{{firstVersion}}/Component";
