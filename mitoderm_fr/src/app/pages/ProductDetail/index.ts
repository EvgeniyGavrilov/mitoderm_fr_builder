import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { ProductDetail as V1 } from "./v1/ProductDetail";

export const PRODUCT_DETAIL_COMPONENT_ID = "ProductDetail";
const versions = () => ({ v1: { Component: V1 } });
export const ProductDetail = createVersionedComponent<VersionedProps<typeof V1>>(
  PRODUCT_DETAIL_COMPONENT_ID, versions, { showVersionControl: false, showEditControl: false },
);
