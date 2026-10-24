import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/ProductSpotlight";
import { productSpotlightDictionary } from "./v1/ProductSpotlight.dict";
export * from "./v1/ProductSpotlight.dict";

export const PRODUCT_SPOTLIGHT_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: productSpotlightDictionary },
});

export const ProductSpotlight = createVersionedComponent<VersionedProps<typeof v1.ProductSpotlight>>(PRODUCT_SPOTLIGHT_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ProductSpotlight, dictionary: module.dictionary }]),
));

export function getProductSpotlightDictionary() {
  return selectVersion(PRODUCT_SPOTLIGHT_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductSpotlight as Component };
