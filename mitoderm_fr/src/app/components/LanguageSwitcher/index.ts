import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/LanguageSwitcher";
import * as v2 from "./v2/LanguageSwitcher";

export const LANGUAGE_SWITCHER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
  v2: { ...v2 },
});

export const LanguageSwitcher = createVersionedComponent<VersionedProps<typeof v1.LanguageSwitcher>>(LANGUAGE_SWITCHER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.LanguageSwitcher }]),
),
// {
//   showVersionControl: false,
//   showEditControl: false,
// }
);

export { LanguageSwitcher as Component };
