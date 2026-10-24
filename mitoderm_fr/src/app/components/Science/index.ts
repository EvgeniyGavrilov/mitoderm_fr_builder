import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Science";
import { scienceDictionary } from "./v1/Science.dict";
export * from "./v1/Science.dict";

export const SCIENCE_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: scienceDictionary },
});

export const Science = createVersionedComponent<VersionedProps<typeof v1.Science>>(SCIENCE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Science, dictionary: module.dictionary }]),
));

export function getScienceDictionary() {
  return selectVersion(SCIENCE_COMPONENT_ID, versions()).value.dictionary;
}

export { Science as Component };
