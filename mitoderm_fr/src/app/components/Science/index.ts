import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as scienceDictionary, type ScienceKey } from "./v1/Component.dict";

export const SCIENCE_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
});

export const Science = createVersionedComponent<VersionedProps<typeof V1>>(SCIENCE_COMPONENT_ID, versions);

export function getScienceDictionary() {
  return selectVersion(SCIENCE_COMPONENT_ID, versions()).value.dictionary;
}

export { Science as Component };
