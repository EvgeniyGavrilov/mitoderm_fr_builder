import { Page as Pagev2V1 } from "./v2/Page";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import identity from "./identity.json";
import { Page as V1 } from "./v1/Page";

// При копировании меняется identity.json; имена файлов и экспорт Page сохраняются.
export const PAGE_ID = identity.id;
const versions = () => ({ v1: { Component: V1 },
  v2: { Component: Pagev2V1 },
});

// Страница собирает секции; у каждой секции собственный редактор и версии.
export const Page = createVersionedComponent<VersionedProps<typeof V1>>(PAGE_ID, versions, {
  showVersionControl: false,
  showEditControl: false,
});
export function getVersions() { return Object.keys(versions()); }
