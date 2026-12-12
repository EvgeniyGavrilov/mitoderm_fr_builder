// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

// export { dictionary as productCategoriesDictionary, type ProductCategoriesKey } from "./v1/Component.dict";

export const PRODUCT_CATEGORIES_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const ProductCategories = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(PRODUCT_CATEGORIES_COMPONENT_ID, versions);

export function getProductCategoriesDictionary() {
  return selectVersion(PRODUCT_CATEGORIES_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductCategories as Component };
