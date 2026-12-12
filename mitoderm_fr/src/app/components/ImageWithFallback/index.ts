// @imports_start
import * as V1 from "./v1/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const IMAGE_WITH_FALLBACK_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const ImageWithFallback = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(IMAGE_WITH_FALLBACK_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false });

export { ImageWithFallback as Component };
