// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const IMAGE_WITH_FALLBACK_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const ImageWithFallback = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(IMAGE_WITH_FALLBACK_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false });

export { ImageWithFallback as Component };
