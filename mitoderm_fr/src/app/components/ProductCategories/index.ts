import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/ProductCategories";
import { productCategoriesDictionary } from "./v1/ProductCategories.dict";
export * from "./v1/ProductCategories.dict";

export const PRODUCT_CATEGORIES_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: productCategoriesDictionary },
});

export const ProductCategories = createVersionedComponent<VersionedProps<typeof v1.ProductCategories>>(PRODUCT_CATEGORIES_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ProductCategories, dictionary: module.dictionary }]),
));

export function getProductCategoriesDictionary() {
  return selectVersion(PRODUCT_CATEGORIES_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductCategories as Component };
