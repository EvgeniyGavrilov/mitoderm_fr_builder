import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/HyphenText";

export const HYPHEN_TEXT_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const HyphenText = createVersionedComponent<VersionedProps<typeof v1.HyphenText>>(HYPHEN_TEXT_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.HyphenText }]),
), { showVersionControl: false, showEditControl: false });

export { HyphenText as Component };
