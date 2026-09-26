import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/Legal";

export const LEGAL_COMPONENT_ID = "Legal";

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const Legal = createVersionedComponent<VersionedProps<typeof v1.Legal>>(LEGAL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Legal }]),
));
