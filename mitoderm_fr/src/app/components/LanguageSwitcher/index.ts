// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const LANGUAGE_SWITCHER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const LanguageSwitcher = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(LANGUAGE_SWITCHER_COMPONENT_ID, versions,
// {
//   showVersionControl: false,
//   showEditControl: false,
// }
);

export { LanguageSwitcher as Component };
