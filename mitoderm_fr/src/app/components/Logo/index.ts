import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/Logo";

export const LOGO_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const Logo = createVersionedComponent<VersionedProps<typeof v1.Logo>>(LOGO_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Logo }]),
), { showVersionControl: false, showEditControl: false });

export { Logo as Component };
