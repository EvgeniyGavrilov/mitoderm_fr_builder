// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V3 from "./v3/useVersion";
import * as V4 from "./v4/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as footerDictionary, type FooterKey } from "./v1/Component.dict";

export const FOOTER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v3: { Component: V3.Component, dictionary: V3.dictionary },
  v4: { Component: V4.Component, dictionary: V4.dictionary },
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
