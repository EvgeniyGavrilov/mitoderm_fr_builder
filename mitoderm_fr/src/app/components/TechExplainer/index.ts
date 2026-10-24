import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/TechExplainer";
import { techExplainerDictionary } from "./v1/TechExplainer.dict";
export * from "./v1/TechExplainer.dict";

export const TECH_EXPLAINER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: techExplainerDictionary },
});

export const TechExplainer = createVersionedComponent<VersionedProps<typeof v1.TechExplainer>>(TECH_EXPLAINER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.TechExplainer, dictionary: module.dictionary }]),
));

export function getTechExplainerDictionary() {
  return selectVersion(TECH_EXPLAINER_COMPONENT_ID, versions()).value.dictionary;
}

export { TechExplainer as Component };
