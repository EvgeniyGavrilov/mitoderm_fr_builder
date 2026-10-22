import { selectVersion } from "@app/versioning/versions";
import { legalDictionary } from "./v1/Legal.dict";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/Legal";

export const LEGAL_COMPONENT_ID = "Legal";

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: legalDictionary },
});

export const Legal = createVersionedComponent<VersionedProps<typeof v1.Legal>>(LEGAL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Legal }]),
));

export function getLegalDictionary() {
  return selectVersion(LEGAL_COMPONENT_ID, versions()).value.dictionary;
}
