import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/WhyMitoderm";
import { whyMitodermDictionary } from "./v1/WhyMitoderm.dict";
export * from "./v1/WhyMitoderm.dict";

export const WHY_MITODERM_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: whyMitodermDictionary },
});

export const WhyMitoderm = createVersionedComponent<VersionedProps<typeof v1.WhyMitoderm>>(WHY_MITODERM_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.WhyMitoderm, dictionary: module.dictionary }]),
));

export function getWhyMitodermDictionary() {
  return selectVersion(WHY_MITODERM_COMPONENT_ID, versions()).value.dictionary;
}

export { WhyMitoderm as Component };
