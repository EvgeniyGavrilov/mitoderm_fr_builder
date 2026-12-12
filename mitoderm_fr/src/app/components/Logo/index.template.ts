// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const LOGO_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Logo = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(LOGO_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false });

export { Logo as Component };
