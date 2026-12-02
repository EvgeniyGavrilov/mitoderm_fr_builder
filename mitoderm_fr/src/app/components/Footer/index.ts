import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import { Component as V2 } from "./v2/Component";
import { dictionary as V2Dictionary } from "./v2/Component.dict";
import { Component as V3 } from "./v3/Component";
import { dictionary as V3Dictionary } from "./v3/Component.dict";
import { Component as V4 } from "./v4/Component";
import { dictionary as V4Dictionary } from "./v4/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as footerDictionary, type FooterKey } from "./v1/Component.dict";

export const FOOTER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
  v2: { Component: V2, dictionary: V2Dictionary },
  v3: { Component: V3, dictionary: V3Dictionary },
  v4: { Component: V4, dictionary: V4Dictionary },
});

export const Footer = createVersionedComponent<VersionedProps<typeof V1>>(FOOTER_COMPONENT_ID, versions);

export function getFooterDictionary() {
  return selectVersion(FOOTER_COMPONENT_ID, versions()).value.dictionary;
}

export function getFooterVersions() {
  return Object.keys(versions());
}

export { Footer as Component };
