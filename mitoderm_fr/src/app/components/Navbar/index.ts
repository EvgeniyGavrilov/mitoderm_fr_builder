import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Navbar";
import { navbarDictionary } from "./v1/Navbar.dict";
export * from "./v1/Navbar.dict";

export const NAVBAR_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: navbarDictionary },
});

export const Navbar = createVersionedComponent<VersionedProps<typeof v1.Navbar>>(NAVBAR_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Navbar, dictionary: module.dictionary }]),
));

export function getNavbarDictionary() {
  return selectVersion(NAVBAR_COMPONENT_ID, versions()).value.dictionary;
}

export { Navbar as Component };
