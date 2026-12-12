// @imports_start
import * as V1 from "./v1/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as productShowcaseDictionary, type ProductShowcaseKey } from "./v1/Component.dict";

export const PRODUCT_SHOWCASE_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const LineHeader = createVersionedComponent<VersionedProps<VersionEntry["Component"]["LineHeader"]>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, entry]) => [version, { Component: entry.Component.LineHeader, dictionary: entry.dictionary }]),
));
export const LineFootnote = createVersionedComponent<VersionedProps<VersionEntry["Component"]["LineFootnote"]>>(PRODUCT_SHOWCASE_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, entry]) => [version, { Component: entry.Component.LineFootnote, dictionary: entry.dictionary }]),
));
export const ProductShowcase = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(PRODUCT_SHOWCASE_COMPONENT_ID, versions);

export function getProductShowcaseDictionary() {
  return selectVersion(PRODUCT_SHOWCASE_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductShowcase as Component };
