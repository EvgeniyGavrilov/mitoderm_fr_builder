// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V3 from "./v3/useVersion";
import * as V4 from "./v4/useVersion";
import * as V5 from "./v5/useVersion";
import * as V6 from "./v6/useVersion";
// @imports_end
import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";

export const SPOTLIGHT_IMAGE_MASK_COMPONENT_ID = identity.id;

const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v3: { Component: V3.Component, dictionary: V3.dictionary },
  v4: { Component: V4.Component, dictionary: V4.dictionary },
  v5: { Component: V5.Component, dictionary: V5.dictionary },
  v6: { Component: V6.Component, dictionary: V6.dictionary },
  // @versions_end
});

type VersionEntry = ReturnType<typeof versions>[keyof ReturnType<typeof versions>];

export const SpotlightImageMask = createVersionedComponent<VersionedProps<VersionEntry["Component"]>>(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, versions);

export { SpotlightImageMask as Component };
