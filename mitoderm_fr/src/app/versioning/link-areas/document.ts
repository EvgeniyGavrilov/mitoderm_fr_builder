export type Bounds = [number, number, number, number];
export type LinkArea = { id: string; name: string; href: string; label: { en: string; ru: string; he: string }; desktop: Bounds; mobile: Bounds };
export type LinkAreasDocument = { schemaVersion: 1; enabled: boolean; areas: LinkArea[] };
export type LayerResponse = { componentId: string; version: string; revision: string; exists: boolean; document: LinkAreasDocument };
export const emptyLayer = (): LinkAreasDocument => ({ schemaVersion: 1, enabled: false, areas: [] });

export function validHref(href: string) {
  if (!href || /[\s\\\u0000-\u001f\u007f]/u.test(href)) return false;
  try {
    const url = new URL(href, 'https://local.invalid');
    const path = decodeURIComponent(url.pathname);
    if (/[\\\u0000-\u001f\u007f]/u.test(path) || url.username || url.password) return false;
    return /^https?:\/\//.test(href) || (href.startsWith('/') && !href.startsWith('//') && !path.startsWith('//')) || (href.startsWith('#') && href.length > 1);
  } catch { return false; }
}
const fields = (value: any, keys: string[]) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const text = (value: unknown, max: number, multiline = false): value is string => typeof value === 'string' && new TextEncoder().encode(value).length <= max && !(multiline ? /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/u : /[\u0000-\u001f\u007f-\u009f]/u).test(value);
const bounds = (value: unknown) => Array.isArray(value) && value.length === 4 && value.every((n, i) => typeof n === 'number' && Number.isFinite(n) && n <= 100 && (i < 2 ? n >= 0 : n > 0));
/** Same narrow image-free DTO is used for requests, server responses and bundled runtime JSON. */
export function isLayer(value: any): value is LinkAreasDocument {
  if (!fields(value, ['schemaVersion', 'enabled', 'areas']) || value.schemaVersion !== 1 || typeof value.enabled !== 'boolean' || !Array.isArray(value.areas) || value.areas.length > 200) return false;
  const ids = new Set<string>();
  return value.areas.every((area: any) => {
    if (!fields(area, ['id', 'name', 'href', 'label', 'desktop', 'mobile']) || !text(area.id, 128) || !area.id.trim() || ids.has(area.id) || !text(area.name, 512) || !text(area.href, 2048) || !validHref(area.href) || !fields(area.label, ['en', 'ru', 'he']) || !['en', 'ru', 'he'].every(lang => text(area.label[lang], 2048, true)) || !bounds(area.desktop) || !bounds(area.mobile)) return false;
    ids.add(area.id); return true;
  });
}
