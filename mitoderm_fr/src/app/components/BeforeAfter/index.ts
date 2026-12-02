import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as beforeAfterDictionary, type BeforeAfterKey } from "./v1/Component.dict";

export const BEFORE_AFTER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
});

export const BeforeAfter = createVersionedComponent<VersionedProps<typeof V1>>(BEFORE_AFTER_COMPONENT_ID, versions);

export function getBeforeAfterDictionary() {
  return selectVersion(BEFORE_AFTER_COMPONENT_ID, versions()).value.dictionary;
}

export { BeforeAfter as Component };
