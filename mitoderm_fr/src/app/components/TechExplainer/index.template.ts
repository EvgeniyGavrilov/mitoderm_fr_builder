// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as techExplainerDictionary, type TechExplainerKey } from "./{{firstVersion}}/Component.dict";

export const TECH_EXPLAINER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const TechExplainer = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(TECH_EXPLAINER_COMPONENT_ID, versions);

export function getTechExplainerDictionary() {
  return selectVersion(TECH_EXPLAINER_COMPONENT_ID, versions()).value.dictionary;
}

export { TechExplainer as Component };
