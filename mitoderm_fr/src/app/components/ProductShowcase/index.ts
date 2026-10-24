import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/ProductShowcase";
import { productShowcaseDictionary } from "./v1/ProductShowcase.dict";
export * from "./v1/ProductShowcase.dict";

export const PRODUCT_SHOWCASE_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: productShowcaseDictionary },
});

export const LineHeader = createVersionedComponent<VersionedProps<typeof v1.LineHeader>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.LineHeader, dictionary: module.dictionary }]),
));
export const LineFootnote = createVersionedComponent<VersionedProps<typeof v1.LineFootnote>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.LineFootnote, dictionary: module.dictionary }]),
));
export const ProductShowcase = createVersionedComponent<VersionedProps<typeof v1.ProductShowcase>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ProductShowcase, dictionary: module.dictionary }]),
));

export function getProductShowcaseDictionary() {
  return selectVersion(PRODUCT_SHOWCASE_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductShowcase as Component };
