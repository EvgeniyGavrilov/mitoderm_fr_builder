import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Events";
import { eventsDictionary } from "./v1/Events.dict";
export * from "./v1/Events.dict";

export const EVENTS_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: eventsDictionary },
});

export const Events = createVersionedComponent<VersionedProps<typeof v1.Events>>(EVENTS_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Events, dictionary: "dictionary" in module ? module.dictionary : undefined }]),
));

export function getEventsDictionary() {
  return selectVersion(EVENTS_COMPONENT_ID, versions()).value.dictionary;
}

export const PAGE_ID = EVENTS_COMPONENT_ID;
export { Events as Page };
export function getVersions() { return Object.keys(versions()); }
