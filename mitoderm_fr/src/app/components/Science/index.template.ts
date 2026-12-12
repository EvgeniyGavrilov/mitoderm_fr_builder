// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as scienceDictionary, type ScienceKey } from "./{{firstVersion}}/Component.dict";

export const SCIENCE_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Science = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(SCIENCE_COMPONENT_ID, versions);

export function getScienceDictionary() {
  return selectVersion(SCIENCE_COMPONENT_ID, versions()).value.dictionary;
}

export { Science as Component };
