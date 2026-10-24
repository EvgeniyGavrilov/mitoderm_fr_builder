import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Intro";
import { introDictionary } from "./v1/Intro.dict";
export * from "./v1/Intro.dict";

export const INTRO_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: introDictionary },
});

export const Intro = createVersionedComponent<VersionedProps<typeof v1.Intro>>(INTRO_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Intro, dictionary: module.dictionary }]),
));

export function getIntroDictionary() {
  return selectVersion(INTRO_COMPONENT_ID, versions()).value.dictionary;
}

export { Intro as Component };
