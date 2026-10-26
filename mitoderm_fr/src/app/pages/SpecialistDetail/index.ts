import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/SpecialistDetail";
import { specialistDetailDictionary } from "./v1/SpecialistDetail.dict";
export * from "./v1/SpecialistDetail.dict";

export const SPECIALIST_DETAIL_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: specialistDetailDictionary },
});

export const SpecialistDetail = createVersionedComponent<VersionedProps<typeof v1.SpecialistDetail>>(SPECIALIST_DETAIL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.SpecialistDetail, dictionary: "dictionary" in module ? module.dictionary : undefined }]),
));

export function getSpecialistDetailDictionary() {
  return selectVersion(SPECIALIST_DETAIL_COMPONENT_ID, versions()).value.dictionary;
}

export const PAGE_ID = SPECIALIST_DETAIL_COMPONENT_ID;
export { SpecialistDetail as Page };
export function getVersions() { return Object.keys(versions()); }
