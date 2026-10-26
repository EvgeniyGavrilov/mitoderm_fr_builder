import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/Journal";
import { journalDictionary } from "./v1/Journal.dict";
export * from "./v1/Journal.dict";

export const JOURNAL_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: journalDictionary },
});

export const Journal = createVersionedComponent<VersionedProps<typeof v1.Journal>>(JOURNAL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Journal, dictionary: "dictionary" in module ? module.dictionary : undefined }]),
));

export function getJournalDictionary() {
  return selectVersion(JOURNAL_COMPONENT_ID, versions()).value.dictionary;
}

export const PAGE_ID = JOURNAL_COMPONENT_ID;
export { Journal as Page };
export function getVersions() { return Object.keys(versions()); }
