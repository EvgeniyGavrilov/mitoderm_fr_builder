import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/CTA";
import * as v2 from "./v2/CTA";
import { cTADictionary as cTAV2Dictionary } from "./v2/CTA.dict";
import { cTADictionary } from "./v1/CTA.dict";
export * from "./v1/CTA.dict";

export const CTA_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: cTADictionary },
  v2: { ...v2, dictionary: cTAV2Dictionary },
});

export const CTA = createVersionedComponent<VersionedProps<typeof v1.CTA>>(CTA_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.CTA, dictionary: module.dictionary }]),
));

export function getCTADictionary() {
  return selectVersion(CTA_COMPONENT_ID, versions()).value.dictionary;
}

export { CTA as Component };
