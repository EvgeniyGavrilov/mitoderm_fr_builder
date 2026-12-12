// @imports_start
import * as V1 from "./v1/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const HYPHEN_TEXT_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const HyphenText = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(HYPHEN_TEXT_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false });

export { HyphenText as Component };
