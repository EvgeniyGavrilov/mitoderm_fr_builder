// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V3 from "./v3/useVersion";
import * as V4 from "./v4/useVersion";
import * as V5 from "./v5/useVersion";
import * as V6 from "./v6/useVersion";
import * as V7 from "./v7/useVersion";
import * as V8 from "./v8/useVersion";
import * as V9 from "./v9/useVersion";
import * as V10 from "./v10/useVersion";
// @imports_end
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v3: { Component: V3.Component, dictionary: V3.dictionary },
  v4: { Component: V4.Component, dictionary: V4.dictionary },
  v5: { Component: V5.Component, dictionary: V5.dictionary },
  v6: { Component: V6.Component, dictionary: V6.dictionary },
  v7: { Component: V7.Component, dictionary: V7.dictionary },
  v8: { Component: V8.Component, dictionary: V8.dictionary },
  v9: { Component: V9.Component, dictionary: V9.dictionary },
  v10: { Component: V10.Component, dictionary: V10.dictionary },
  // @versions_end
});
export const Component = createVersionedComponent<Record<string, never>>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
