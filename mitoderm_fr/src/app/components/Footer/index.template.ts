// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as footerDictionary, type FooterKey } from "./{{firstVersion}}/Component.dict";

export const FOOTER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const Footer = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(FOOTER_COMPONENT_ID, versions);

export function getFooterDictionary() {
  return selectVersion(FOOTER_COMPONENT_ID, versions()).value.dictionary;
}

export function getFooterVersions() {
  return Object.keys(versions());
}

export { Footer as Component };
