import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const IMAGE_WITH_FALLBACK_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
});

export const ImageWithFallback = createVersionedComponent<VersionedProps<typeof V1>>(IMAGE_WITH_FALLBACK_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false });

export { ImageWithFallback as Component };
