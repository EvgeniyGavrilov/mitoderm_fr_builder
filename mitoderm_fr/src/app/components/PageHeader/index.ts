import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/PageHeader";

export const PAGE_HEADER_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const PageHeader = createVersionedComponent<VersionedProps<typeof v1.PageHeader>>(PAGE_HEADER_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.PageHeader }]),
));

export { PageHeader as Component };
