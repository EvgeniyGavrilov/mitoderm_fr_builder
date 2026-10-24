import { Component as RegisteredV10Component } from "./v10/Component";
import { dictionary as RegisteredV10Dictionary } from "./v10/Component.dict";
import { Component as RegisteredV9Component } from "./v9/Component";
import { dictionary as RegisteredV9Dictionary } from "./v9/Component.dict";
import { Component as RegisteredV8Component } from "./v8/Component";
import { dictionary as RegisteredV8Dictionary } from "./v8/Component.dict";
import { Component as RegisteredV7Component } from "./v7/Component";
import { dictionary as RegisteredV7Dictionary } from "./v7/Component.dict";
import { Component as RegisteredV6Component } from "./v6/Component";
import { dictionary as RegisteredV6Dictionary } from "./v6/Component.dict";
import { Component as RegisteredV5Component } from "./v5/Component";
import { dictionary as RegisteredV5Dictionary } from "./v5/Component.dict";
import { Component as RegisteredV4Component } from "./v4/Component";
import { dictionary as RegisteredV4Dictionary } from "./v4/Component.dict";
import { Component as RegisteredV3Component } from "./v3/Component";
import { dictionary as RegisteredV3Dictionary } from "./v3/Component.dict";
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";
import { Component as V1 } from "./v1/Component";
import { Component as V2 } from "./v2/Component";
import { dictionary as dictionaryV2 } from "./v2/Component.dict";
import { dictionary } from "./v1/Component.dict";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({ v1: { Component: V1, dictionary }, v2: { Component: V2, dictionary: dictionaryV2 }, v3: { Component: RegisteredV3Component, dictionary: RegisteredV3Dictionary }, v4: { Component: RegisteredV4Component, dictionary: RegisteredV4Dictionary }, v5: { Component: RegisteredV5Component, dictionary: RegisteredV5Dictionary }, v6: { Component: RegisteredV6Component, dictionary: RegisteredV6Dictionary }, v7: { Component: RegisteredV7Component, dictionary: RegisteredV7Dictionary }, v8: { Component: RegisteredV8Component, dictionary: RegisteredV8Dictionary }, v9: { Component: RegisteredV9Component, dictionary: RegisteredV9Dictionary }, v10: { Component: RegisteredV10Component, dictionary: RegisteredV10Dictionary } });
export const Component = createVersionedComponent<Record<string, never>>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
