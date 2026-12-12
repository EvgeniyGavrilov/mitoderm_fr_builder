// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V4 from "./v4/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v4: { Component: V4.Component, dictionary: V4.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];
type DictionaryKeys<T> = T extends { dictionary: infer D } ? keyof D : never;
export type CTAKey = DictionaryKeys<VersionEntry>;
export { dictionary as cTADictionary } from "./v1/useVersion";
export const CTA_COMPONENT_ID = identity.id;
export const CTA = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(CTA_COMPONENT_ID, versions);
export function getCTADictionary() {
  return selectVersion(CTA_COMPONENT_ID, versions()).value.dictionary;
}
export { CTA as Component };
