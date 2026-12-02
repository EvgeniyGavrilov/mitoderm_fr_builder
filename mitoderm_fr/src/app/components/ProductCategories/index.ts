import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import { Component as V2 } from "./v2/Component";
import { dictionary as V2Dictionary } from "./v2/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

// export { dictionary as productCategoriesDictionary, type ProductCategoriesKey } from "./v1/Component.dict";

export const PRODUCT_CATEGORIES_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
  v2: { Component: V2, dictionary: V2Dictionary },
});

export const ProductCategories = createVersionedComponent<VersionedProps<typeof V1>>(PRODUCT_CATEGORIES_COMPONENT_ID, versions);

export function getProductCategoriesDictionary() {
  return selectVersion(PRODUCT_CATEGORIES_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductCategories as Component };
