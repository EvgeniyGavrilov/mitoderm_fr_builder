// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];
type DictionaryKeys<T> = T extends { dictionary: infer D } ? keyof D : never;
export type CTAKey = DictionaryKeys<VersionEntry>;
export { dictionary as cTADictionary } from "./{{firstVersion}}/useVersion";
export const CTA_COMPONENT_ID = identity.id;
export const CTA = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(CTA_COMPONENT_ID, versions);
export function getCTADictionary() {
  return selectVersion(CTA_COMPONENT_ID, versions()).value.dictionary;
}
export { CTA as Component };
