import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/BeforeAfter";
import { beforeAfterDictionary } from "./v1/BeforeAfter.dict";
export * from "./v1/BeforeAfter.dict";

export const BEFORE_AFTER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: beforeAfterDictionary },
});

export const BeforeAfter = createVersionedComponent<VersionedProps<typeof v1.BeforeAfter>>(BEFORE_AFTER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.BeforeAfter, dictionary: module.dictionary }]),
));

export function getBeforeAfterDictionary() {
  return selectVersion(BEFORE_AFTER_COMPONENT_ID, versions()).value.dictionary;
}

export { BeforeAfter as Component };
