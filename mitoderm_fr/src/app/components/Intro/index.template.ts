// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as introDictionary, type IntroKey } from "./{{firstVersion}}/Component.dict";

export const INTRO_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Intro = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(INTRO_COMPONENT_ID, versions);

export function getIntroDictionary() {
  return selectVersion(INTRO_COMPONENT_ID, versions()).value.dictionary;
}

export { Intro as Component };
