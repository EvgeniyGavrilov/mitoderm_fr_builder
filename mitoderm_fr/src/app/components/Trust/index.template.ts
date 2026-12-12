// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as trustDictionary, type TrustKey } from "./{{firstVersion}}/Component.dict";

export const TRUST_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Trust = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(TRUST_COMPONENT_ID, versions);

export function getTrustDictionary() {
  return selectVersion(TRUST_COMPONENT_ID, versions()).value.dictionary;
}

export { Trust as Component };
