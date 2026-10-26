import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Specialists";
import { specialistsDictionary } from "./v1/Specialists.dict";
export * from "./v1/Specialists.dict";

export const SPECIALISTS_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: specialistsDictionary },
});

export const Specialists = createVersionedComponent<VersionedProps<typeof v1.Specialists>>(SPECIALISTS_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Specialists, dictionary: "dictionary" in module ? module.dictionary : undefined }]),
));

export function getSpecialistsDictionary() {
  return selectVersion(SPECIALISTS_COMPONENT_ID, versions()).value.dictionary;
}

export const PAGE_ID = SPECIALISTS_COMPONENT_ID;
export { Specialists as Page };
export function getVersions() { return Object.keys(versions()); }
