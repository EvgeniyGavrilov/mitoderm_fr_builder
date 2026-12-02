import { useEffect, useState } from "react";
import { editorFetch } from "@app/auth/api";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { useTextEditingEnabled, useVersionInspection } from "@app/versioning/EditingContext";
import { useOptionalLang } from "@i18n/i18n";
import initialData from "./areas.json";
import { EditableText } from "@app/versioning/EditableText";
import { HoverReveal } from "@app/versioning/HoverReveal";
import { AREAS_SAVED_EVENT, type AreasSavedDetail, type AreasDocument } from "./areasDocument";
import { EditableArea, type AreaBounds } from "./EditableArea";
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

type Bounds = AreaBounds;
type Document = AreasDocument;
const initial = initialData as Document;
const assets: Record<string, string> = { "collection-desktop.webp": desktopImage, "collection-mobile.webp": mobileImage };
function imageSource(source: string) { return assets[source] ?? source; }

function Collection({ mobile, fallback, document, update, selected, select, lang, editing }: { mobile: boolean; fallback: string; document: Document; update: (id: string, bounds: Bounds) => void; selected: Set<string>; select: (id: string, checked: boolean) => void; lang: "en" | "ru" | "he"; editing: boolean }) {
  return (
    <div className={`SpotlightImageMask-v3__art ${mobile ? "SpotlightImageMask-v3__art--mobile" : "SpotlightImageMask-v3__art--desktop"}`}>
      <img src={imageSource(mobile ? document.images.mobile : document.images.desktop)} alt="" onError={(event) => { if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; }} />
      <nav aria-label="Mitoderm products" data-area-inspection={editing || undefined}>
        {document.areas.map(({ id, href, desktop, mobile: portrait, label }) => {
          const product = products.find((item) => item.id === id);
          const name = label[lang] || product?.name || id;
          const bounds = mobile ? portrait : desktop;
          const [x, y, width, height] = bounds;
          return <div key={id} className="SpotlightImageMask-v5__item">
            <Link to={href} className="SpotlightImageMask-v3__hotspot" style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }} aria-label={name}>
              <HoverReveal className="SpotlightImageMask-v3__tooltip"><EditableText>{name}</EditableText> <span aria-hidden="true">↗</span></HoverReveal>
            </Link>
            {editing && <EditableArea bounds={bounds} label={name} selected={selected.has(id)} onSelect={(checked) => select(id, checked)} onChange={(next) => update(id, next)}>{null}</EditableArea>}
          </div>;
        })}
      </nav>
    </div>
  );
}

export function Component({ imgTopSrc, className = "", mobileSources }: SpotlightImageMaskProps) {
  const language = useOptionalLang();
  const lang = language?.lang ?? "en";
  const inspection = useVersionInspection();
  const enabled = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  const editing = inspection && enabled && authenticated;
  const [document, setDocument] = useState<Document>(initial);
  const visibleDocument = document.enabled === false ? { ...document, areas: [] } : document;
  const [saved, setSaved] = useState<Document | null>(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newHref, setNewHref] = useState("");
  const [addError, setAddError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const select = (id: string, checked: boolean) => setSelected((current) => { const next = new Set(current); if (checked) next.add(id); else next.delete(id); return next; });
  useEffect(() => {
    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<AreasSavedDetail>).detail;
      if (detail.componentId !== "SpotlightImageMask" || detail.version !== "v5") return;
      setSaved(detail.document);
      setDocument(current => ({ ...current, enabled: detail.document.enabled }));
    };
    window.addEventListener(AREAS_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(AREAS_SAVED_EVENT, onSaved);
  }, []);
  useEffect(() => {
    if (!editing) return;
    const controller = new AbortController();
    editorFetch("/ui-builder/components/areas?componentId=SpotlightImageMask&version=v5", { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("Не удалось загрузить данные"); return response.json(); })
      .then((result) => { setDocument(result.document); setSaved(result.document); setStatus(""); })
      .catch((error) => { if (!controller.signal.aborted) setStatus(error.message); });
    return () => controller.abort();
  }, [editing]);
  const update = (id: string, key: "mobile" | "desktop", bounds: Bounds) => saved && setDocument((current) => ({ ...current, areas: current.areas.map((area) => area.id === id ? { ...area, [key]: bounds } : area) }));
  const addArea = () => {
    const label = newLabel.trim(), href = newHref.trim();
    if (!label || !href.startsWith("/") || href.startsWith("//") || href.length > 2048) {
      setAddError("Укажите название и внутреннюю ссылку, начинающуюся с /.");
      return;
    }
    if (!saved || document.areas.length >= 200) {
      setAddError("Нельзя добавить больше 200 областей.");
      return;
    }
    let number = 1;
    while (document.areas.some((area) => area.id === `area-${number}`)) number++;
    const labels = { en: "", ru: "", he: "", [lang]: label };
    setDocument((current) => ({ ...current, areas: [...current.areas, { id: `area-${number}`, href, label: labels, desktop: [50, 50, 10, 10], mobile: [50, 50, 10, 10] }] }));
    select(`area-${number}`, true);
    setNewLabel(""); setNewHref(""); setAddError("");
  };
  const save = async () => {
    if (!saved || saving) return;
    setSaving(true);
    setStatus("Сохранение…");
    try {
      const response = await editorFetch("/ui-builder/components/areas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ componentId: "SpotlightImageMask", version: "v5", expected: saved, document }) });
      if (!response.ok) throw new Error(response.status === 409 ? "Данные изменились. Перезагрузите перед сохранением." : "Не удалось сохранить данные");
      const result = await response.json();
      setSaved(result.document);
      setDocument(result.document);
      window.dispatchEvent(new CustomEvent<AreasSavedDetail>(AREAS_SAVED_EVENT, { detail: { componentId: "SpotlightImageMask", version: "v5", document: result.document } }));
      setStatus("Сохранено");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Не удалось сохранить данные"); }
    finally { setSaving(false); }
  };
  return <section className={`SpotlightImageMask-v3 SpotlightImageMask-v5 ${className}`}>
    <Collection mobile={false} fallback={imgTopSrc} document={visibleDocument} update={(id, bounds) => update(id, "desktop", bounds)} selected={selected} select={select} lang={lang} editing={editing} />
    <Collection mobile fallback={mobileSources?.imgTopSrc ?? imgTopSrc} document={visibleDocument} update={(id, bounds) => update(id, "mobile", bounds)} selected={selected} select={select} lang={lang} editing={editing} />
    {editing && <div data-editor-tools className="area-editor">
      <h3>Области и подписи</h3>
      {(["desktop", "mobile"] as const).map((kind) => <label key={kind}>{kind === "desktop" ? "Изображение для компьютера" : "Изображение для телефона"}<input disabled={!saved} value={document.images[kind]} onChange={(e) => setDocument((current) => ({ ...current, images: { ...current.images, [kind]: e.target.value } }))} /></label>)}
      <label>Название новой области<input disabled={!saved} maxLength={512} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} /></label>
      <label>Ссылка новой области<input disabled={!saved} maxLength={2048} placeholder="/product/..." value={newHref} onChange={(e) => setNewHref(e.target.value)} /></label>
      <button type="button" disabled={!saved || saving} onClick={addArea}>Добавить область</button>
      {addError && <span role="alert">{addError}</span>}
      <p>Отметьте квадрат на изображении, чтобы показать область в списке.</p>
      {document.areas.filter((area) => selected.has(area.id)).map((area) => <div key={area.id}>
        <h4>{area.name || area.label[lang] || products.find((p) => p.id === area.id)?.name || area.id}</h4>
        <label>Название области {area.id}<input disabled={!saved} maxLength={512} value={area.name ?? ""} placeholder={area.label[lang] || products.find((p) => p.id === area.id)?.name || area.id} onChange={(e) => setDocument((current) => ({ ...current, areas: current.areas.map((item) => item.id === area.id ? { ...item, name: e.target.value } : item) }))} /></label>
        <label>{area.id} ({lang})<input disabled={!saved} value={area.label[lang]} placeholder={products.find((p) => p.id === area.id)?.name ?? area.id} onChange={(e) => setDocument((current) => ({ ...current, areas: current.areas.map((item) => item.id === area.id ? { ...item, label: { ...item.label, [lang]: e.target.value } } : item) }))} /></label>
        <label>{area.id} URL<input disabled={!saved} value={area.href} onChange={(e) => setDocument((current) => ({ ...current, areas: current.areas.map((item) => item.id === area.id ? { ...item, href: e.target.value } : item) }))} /></label>
      </div>)}
      <button type="button" disabled={!saved || saving} onClick={save}>Сохранить</button><span role="status">{status}</span>
    </div>}
  </section>;
}
export { Component as SpotlightImageMask };
