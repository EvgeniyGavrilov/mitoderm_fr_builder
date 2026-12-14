import { useEffect, useState, type CSSProperties } from "react";
import { editorFetch } from "@app/auth/api";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { useTextEditingEnabled, useVersionInspection } from "@app/versioning/EditingContext";
import { useOptionalLang } from "@i18n/i18n";
import initialData from "./areas.json";
import { EditableText } from "@app/versioning/EditableText";
import { HoverReveal } from "@app/versioning/HoverReveal";
import { AREAS_SAVED_EVENT, type AreasSavedDetail, type AreasDocument } from "./areasDocument";
import initialLinks from './link-areas.json';
import { useComponentLinkAreas } from '@app/versioning/link-areas/ComponentLinkAreas';
import { LinkAreas } from '@app/versioning/link-areas/LinkAreas';
import type { LinkAreasDocument } from '@app/versioning/link-areas/document';
import { Link } from "react-router";
import { products } from "@data/products";
import desktopImage from "./assets/collection-desktop.webp";
import mobileImage from "./assets/collection-mobile.webp";
import "./Component.css";

export interface SpotlightImageMaskProps {
  imgBottomSrc: string;
  imgTopSrc: string;
  radius?: number;
  followDelay?: number;
  className?: string;
  mobileSources?: { imgBottomSrc: string; imgTopSrc: string };
}

type Document = AreasDocument;
const initial = initialData as Document;
const assets: Record<string, string> = { "collection-desktop.webp": desktopImage, "collection-mobile.webp": mobileImage };
function imageSource(source: string) { return assets[source] ?? source; }

function Collection({ mobile, fallback, glow, radius, followDelay, document, links, change, lang, editing }: { mobile: boolean; fallback: string; glow: string; radius: number; followDelay: number; document: Document; links: LinkAreasDocument; change(value: LinkAreasDocument): void; lang: "en" | "ru" | "he"; editing: boolean }) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const maskStyle = { '--spotlight-x': `${point?.x ?? 0}px`, '--spotlight-y': `${point?.y ?? 0}px`, '--spotlight-radius': `${Math.max(0, radius)}px`, '--spotlight-delay': `${Math.max(0, followDelay)}ms` } as CSSProperties;
  return <div className={`SpotlightImageMask-v3__art ${mobile ? "SpotlightImageMask-v3__art--mobile" : "SpotlightImageMask-v3__art--desktop"}`} onPointerMove={event => { const rect = event.currentTarget.getBoundingClientRect(); setPoint({ x: event.clientX - rect.left, y: event.clientY - rect.top }); }} onPointerLeave={() => setPoint(null)}>
    <img src={imageSource(mobile ? document.images.mobile : document.images.desktop)} alt="" onError={event => { if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; }} />
    <img className="SpotlightImageMask-v6__glow" src={glow} alt="" aria-hidden="true" data-visible={point !== null} style={maskStyle} onLoad={event => { event.currentTarget.style.visibility = ""; }} onError={event => { event.currentTarget.style.visibility = "hidden"; }} />
    <nav aria-label="Mitoderm products" data-area-inspection={editing || undefined}>
      {links.enabled && links.areas.map(({ id, name, href, desktop, mobile: portrait, label }) => {
        const caption = label[lang] || name || products.find(item => item.id === id)?.name || id;
        const [x, y, width, height] = mobile ? portrait : desktop;
        return <Link key={id} to={href} className="SpotlightImageMask-v3__hotspot" tabIndex={editing ? -1 : undefined}
          style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }} aria-label={caption}>
          <HoverReveal className="SpotlightImageMask-v3__tooltip"><EditableText>{caption}</EditableText> <span aria-hidden="true">↗</span></HoverReveal>
        </Link>;
      })}
    </nav>
    {editing && <LinkAreas value={links} onChange={change} viewport={mobile ? 'mobile' : 'desktop'} editing controls={false} renderLinks={false} />}
  </div>;
}

export function Component({ imgTopSrc, imgBottomSrc, radius = 120, followDelay = 140, className = "", mobileSources }: SpotlightImageMaskProps) {
  const language = useOptionalLang();
  const lang = language?.lang ?? "en";
  const inspection = useVersionInspection();
  const enabled = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  const editing = inspection && enabled && authenticated;
  const [document, setDocument] = useState<Document>(initial);
  const layer = useComponentLinkAreas();
  const links = layer ? (layer.editing ? layer.document : layer.saved) : initialLinks as LinkAreasDocument;
  const editingLinks = Boolean(layer?.editing && !layer.saving && layer.error !== 'source');
  const [saved, setSaved] = useState<Document>(initial);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<AreasSavedDetail>).detail;
      if (detail.componentId !== "SpotlightImageMask" || detail.version !== "v6") return;
      setSaved(detail.document);
      setDocument(detail.document);
    };
    window.addEventListener(AREAS_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(AREAS_SAVED_EVENT, onSaved);
  }, []);
  const save = async () => {
    if (!saved || saving) return;
    setSaving(true);
    setStatus("Сохранение…");
    try {
      const response = await editorFetch("/ui-builder/components/areas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ componentId: "SpotlightImageMask", version: "v6", expected: saved, document }) });
      if (!response.ok) throw new Error(response.status === 409 ? "Данные изменились. Перезагрузите перед сохранением." : "Не удалось сохранить данные");
      const result = await response.json();
      setSaved(result.document);
      setDocument(result.document);
      window.dispatchEvent(new CustomEvent<AreasSavedDetail>(AREAS_SAVED_EVENT, { detail: { componentId: "SpotlightImageMask", version: "v6", document: result.document } }));
      setStatus("Сохранено");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Не удалось сохранить данные"); }
    finally { setSaving(false); }
  };
  return <section data-component-link-areas="native" className={`SpotlightImageMask-v3 SpotlightImageMask-v5 ${className}`}>
    <Collection mobile={false} fallback={imgTopSrc} glow={imgBottomSrc} radius={radius} followDelay={followDelay} document={document} links={links} change={value => layer?.change(value)} lang={lang} editing={editingLinks} />
    <Collection mobile fallback={mobileSources?.imgTopSrc ?? imgTopSrc} glow={mobileSources?.imgBottomSrc ?? imgBottomSrc} radius={radius} followDelay={followDelay} document={document} links={links} change={value => layer?.change(value)} lang={lang} editing={editingLinks} />
    {editing && <div data-editor-tools className="area-editor">
      <h3>Изображения коллекции</h3>
      {(["desktop", "mobile"] as const).map(kind => <label key={kind}>{kind === "desktop" ? "Изображение для компьютера" : "Изображение для телефона"}<input disabled={saving} value={document.images[kind]} onChange={event => setDocument(current => ({ ...current, images: { ...current.images, [kind]: event.target.value } }))} /></label>)}
      <button type="button" disabled={saving || JSON.stringify(document) === JSON.stringify(saved)} onClick={save}>Сохранить изображения</button><span role="status">{status}</span>
    </div>}
  </section>;
}
export { Component as SpotlightImageMask };
