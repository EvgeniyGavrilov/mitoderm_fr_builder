// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const HERO_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Hero = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(HERO_COMPONENT_ID, versions);

export { Hero as Component };
