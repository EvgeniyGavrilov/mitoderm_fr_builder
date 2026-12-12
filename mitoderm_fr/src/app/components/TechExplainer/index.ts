// @imports_start
import * as V1 from "./v1/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as techExplainerDictionary, type TechExplainerKey } from "./v1/Component.dict";

export const TECH_EXPLAINER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const TechExplainer = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(TECH_EXPLAINER_COMPONENT_ID, versions);

export function getTechExplainerDictionary() {
  return selectVersion(TECH_EXPLAINER_COMPONENT_ID, versions()).value.dictionary;
}

export { TechExplainer as Component };
