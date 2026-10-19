import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v2 from "./v2/Component";
import * as v1 from "./v1/SpotlightImageMask";

export const SPOTLIGHT_IMAGE_MASK_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
  v2: { ...v2 },
});

export const SpotlightImageMask = createVersionedComponent<VersionedProps<typeof v2.SpotlightImageMask>>(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.SpotlightImageMask }]),
));

export { SpotlightImageMask as Component };
