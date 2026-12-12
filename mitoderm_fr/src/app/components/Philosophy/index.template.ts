// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as philosophyDictionary, type PhilosophyKey } from "./{{firstVersion}}/Component.dict";

export const PHILOSOPHY_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Philosophy = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(PHILOSOPHY_COMPONENT_ID, versions);

export function getPhilosophyDictionary() {
  return selectVersion(PHILOSOPHY_COMPONENT_ID, versions()).value.dictionary;
}

export { Philosophy as Component };
