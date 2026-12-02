import { Component as RegisteredV5Component } from "./v5/Component";
import { dictionary as RegisteredV5Dictionary } from "./v5/Component.dict";
import { Component as RegisteredV4Component } from "./v4/Component";
import { dictionary as RegisteredV4Dictionary } from "./v4/Component.dict";
import { Component as RegisteredV3Component } from "./v3/Component";
import { dictionary as RegisteredV3Dictionary } from "./v3/Component.dict";
import { Component as V1 } from "./v1/Component";
import { dictionary as V1Dictionary } from "./v1/Component.dict";
import { Component as V2 } from "./v2/Component";
import { dictionary as V2Dictionary } from "./v2/Component.dict";
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const SPOTLIGHT_IMAGE_MASK_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { Component: V1, dictionary: V1Dictionary },
  v2: { Component: V2, dictionary: V2Dictionary }, v3: { Component: RegisteredV3Component, dictionary: RegisteredV3Dictionary }, v4: { Component: RegisteredV4Component, dictionary: RegisteredV4Dictionary }, v5: { Component: RegisteredV5Component, dictionary: RegisteredV5Dictionary } });

export const SpotlightImageMask = createVersionedComponent<VersionedProps<typeof V2>>(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, versions);

export { SpotlightImageMask as Component };
