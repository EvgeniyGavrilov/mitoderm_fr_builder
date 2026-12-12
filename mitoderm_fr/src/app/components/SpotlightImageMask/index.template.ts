// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const SPOTLIGHT_IMAGE_MASK_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const SpotlightImageMask = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, versions);

export { SpotlightImageMask as Component };
