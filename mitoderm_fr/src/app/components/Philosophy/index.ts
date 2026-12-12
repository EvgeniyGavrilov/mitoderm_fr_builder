// @imports_start
import * as V1 from "./v1/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as philosophyDictionary, type PhilosophyKey } from "./v1/Component.dict";

export const PHILOSOPHY_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Philosophy = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(PHILOSOPHY_COMPONENT_ID, versions);

export function getPhilosophyDictionary() {
  return selectVersion(PHILOSOPHY_COMPONENT_ID, versions()).value.dictionary;
}

export { Philosophy as Component };
