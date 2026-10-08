import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/ImageWithFallback";

export const IMAGE_WITH_FALLBACK_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const ImageWithFallback = createVersionedComponent<VersionedProps<typeof v1.ImageWithFallback>>(IMAGE_WITH_FALLBACK_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ImageWithFallback }]),
), { showVersionControl: false, showEditControl: false });

export { ImageWithFallback as Component };
