import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/ProductDetail";
import { productDetailDictionary } from "./v1/ProductDetail.dict";
export * from "./v1/ProductDetail.dict";

export const PRODUCT_DETAIL_COMPONENT_ID = "ProductDetail";

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: productDetailDictionary },
});

export const ProductDetail = createVersionedComponent<VersionedProps<typeof v1.ProductDetail>>(PRODUCT_DETAIL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ProductDetail }]),
));

export function getProductDetailDictionary() {
  return selectVersion(PRODUCT_DETAIL_COMPONENT_ID, versions()).value.dictionary;
}
