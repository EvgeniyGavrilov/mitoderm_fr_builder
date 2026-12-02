import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import { Component as V2 } from "./v2/Component";
import { dictionary as V2Dictionary } from "./v2/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const LANGUAGE_SWITCHER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
  v2: { Component: V2, dictionary: V2Dictionary },
});

export const LanguageSwitcher = createVersionedComponent<VersionedProps<typeof V1>>(LANGUAGE_SWITCHER_COMPONENT_ID, versions,
// {
//   showVersionControl: false,
//   showEditControl: false,
// }
);

export { LanguageSwitcher as Component };
