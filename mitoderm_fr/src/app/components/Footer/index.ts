import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Footer";
import * as v2 from "./v2/Footer";
import * as v3 from "./v3/Footer";
import * as v4 from "./v4/Footer";
import { footerDictionary as footerV4Dictionary } from "./v4/Footer.dict";
import { footerDictionary as footerV3Dictionary } from "./v3/Footer.dict";
import { footerDictionary as footerV2Dictionary } from "./v2/Footer.dict";
import { footerDictionary } from "./v1/Footer.dict";
export * from "./v1/Footer.dict";

export const FOOTER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: footerDictionary },
  v2: { ...v2, dictionary: footerV2Dictionary },
  v3: { ...v3, dictionary: footerV3Dictionary },
  v4: { ...v4, dictionary: footerV4Dictionary },
});

export const Footer = createVersionedComponent<VersionedProps<typeof v1.Footer>>(FOOTER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Footer, dictionary: module.dictionary }]),
));

export function getFooterDictionary() {
  return selectVersion(FOOTER_COMPONENT_ID, versions()).value.dictionary;
}

export function getFooterVersions() {
  return Object.keys(versions());
}

export { Footer as Component };
