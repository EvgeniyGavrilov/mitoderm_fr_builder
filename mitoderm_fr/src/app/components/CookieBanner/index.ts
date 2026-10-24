import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/CookieBanner";
import { cookieBannerDictionary } from "./v1/CookieBanner.dict";
export * from "./v1/CookieBanner.dict";

export const COOKIE_BANNER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: cookieBannerDictionary },
});

export const CookieBanner = createVersionedComponent<VersionedProps<typeof v1.CookieBanner>>(COOKIE_BANNER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.CookieBanner, dictionary: module.dictionary }]),
));

export function getCookieBannerDictionary() {
  return selectVersion(COOKIE_BANNER_COMPONENT_ID, versions()).value.dictionary;
}

export { CookieBanner as Component };
