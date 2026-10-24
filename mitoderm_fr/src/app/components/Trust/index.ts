import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Trust";
import { trustDictionary } from "./v1/Trust.dict";
export * from "./v1/Trust.dict";

export const TRUST_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: trustDictionary },
});

export const Trust = createVersionedComponent<VersionedProps<typeof v1.Trust>>(TRUST_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Trust, dictionary: module.dictionary }]),
));

export function getTrustDictionary() {
  return selectVersion(TRUST_COMPONENT_ID, versions()).value.dictionary;
}

export { Trust as Component };
