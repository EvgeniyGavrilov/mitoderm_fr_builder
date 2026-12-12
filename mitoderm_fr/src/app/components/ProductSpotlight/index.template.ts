// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as productSpotlightDictionary, type ProductSpotlightKey } from "./{{firstVersion}}/Component.dict";

export const PRODUCT_SPOTLIGHT_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const ProductSpotlight = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(PRODUCT_SPOTLIGHT_COMPONENT_ID, versions);

export function getProductSpotlightDictionary() {
  return selectVersion(PRODUCT_SPOTLIGHT_COMPONENT_ID, versions()).value.dictionary;
}

export { ProductSpotlight as Component };
