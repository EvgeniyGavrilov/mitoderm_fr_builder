// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";

export { dictionary as cookieBannerDictionary, type CookieBannerKey } from "./{{firstVersion}}/Component.dict";

export const COOKIE_BANNER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const CookieBanner = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(COOKIE_BANNER_COMPONENT_ID, versions);

export function getCookieBannerDictionary() {
  return selectVersion(COOKIE_BANNER_COMPONENT_ID, versions()).value.dictionary;
}

export { CookieBanner as Component };
