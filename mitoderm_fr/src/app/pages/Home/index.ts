import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/Home";

export const HOME_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const Home = createVersionedComponent<VersionedProps<typeof v1.Home>>(HOME_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Home }]),
), {
  showVersionControl: false,
  showEditControl: false,
});

export const PAGE_ID = HOME_COMPONENT_ID;
export { Home as Page };
export function getVersions() { return Object.keys(versions()); }
