import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as productShowcaseDictionary, type ProductShowcaseKey } from "./v1/Component.dict";

export const PRODUCT_SHOWCASE_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
});

export const LineHeader = createVersionedComponent<VersionedProps<typeof V1.LineHeader>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, entry]) => [version, { Component: entry.Component.LineHeader, dictionary: entry.dictionary }]),
));
export const LineFootnote = createVersionedComponent<VersionedProps<typeof V1.LineFootnote>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, entry]) => [version, { Component: entry.Component.LineFootnote, dictionary: entry.dictionary }]),
));
export const ProductShowcase = createVersionedComponent<VersionedProps<typeof V1>>(PRODUCT_SHOWCASE_COMPONENT_ID, versions);

export function getProductShowcaseDictionary() {
  return selectVersion(PRODUCT_SHOWCASE_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductShowcase as Component };
