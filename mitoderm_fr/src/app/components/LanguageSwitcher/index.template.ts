// @imports_start
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const LANGUAGE_SWITCHER_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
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
