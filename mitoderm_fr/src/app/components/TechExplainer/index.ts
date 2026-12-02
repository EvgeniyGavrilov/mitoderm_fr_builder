import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as techExplainerDictionary, type TechExplainerKey } from "./v1/Component.dict";

export const TECH_EXPLAINER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
});

export const TechExplainer = createVersionedComponent<VersionedProps<typeof V1>>(TECH_EXPLAINER_COMPONENT_ID, versions);

export function getTechExplainerDictionary() {
  return selectVersion(TECH_EXPLAINER_COMPONENT_ID, versions()).value.dictionary;
}

export { TechExplainer as Component };
