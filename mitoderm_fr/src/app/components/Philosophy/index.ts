import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Philosophy";
import { philosophyDictionary } from "./v1/Philosophy.dict";
export * from "./v1/Philosophy.dict";

export const PHILOSOPHY_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: philosophyDictionary },
});

export const Philosophy = createVersionedComponent<VersionedProps<typeof v1.Philosophy>>(PHILOSOPHY_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Philosophy, dictionary: module.dictionary }]),
));

export function getPhilosophyDictionary() {
  return selectVersion(PHILOSOPHY_COMPONENT_ID, versions()).value.dictionary;
}

export { Philosophy as Component };
