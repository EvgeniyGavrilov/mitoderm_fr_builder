import type { AreaBounds as Bounds } from "./EditableArea";

export type AreasDocument = {
  schemaVersion: 1;
  enabled?: boolean;
  images: { desktop: string; mobile: string };
  areas: { id: string; name?: string; href: string; label: { en: string; ru: string; he: string }; desktop: Bounds; mobile: Bounds }[];
};
export function isAreasDocument(value: any): value is AreasDocument {
  return value && typeof value === 'object' && !Array.isArray(value) && value.schemaVersion === 1 &&
    (value.enabled === undefined || typeof value.enabled === 'boolean') && Array.isArray(value.areas) &&
    typeof value.images?.desktop === 'string' && typeof value.images?.mobile === 'string';
}

export const AREAS_SAVED_EVENT = "mitoderm-areas-saved";
export type AreasSavedDetail = { componentId: string; version: string; document: AreasDocument };
