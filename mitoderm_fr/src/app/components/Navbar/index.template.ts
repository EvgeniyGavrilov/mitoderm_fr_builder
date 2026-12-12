// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as navbarDictionary, type NavbarKey } from "./{{firstVersion}}/Component.dict";

export const NAVBAR_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Navbar = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(NAVBAR_COMPONENT_ID, versions);

export function getNavbarDictionary() {
  return selectVersion(NAVBAR_COMPONENT_ID, versions()).value.dictionary;
}

export { Navbar as Component };
