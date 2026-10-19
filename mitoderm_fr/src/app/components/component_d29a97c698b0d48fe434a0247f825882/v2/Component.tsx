import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { EditableText } from "@app/versioning/EditableText";
import { useLang } from "@i18n/i18n";
import "./Component.css";

export function Component() {
  const host = useRef<HTMLDivElement>(null);
  const { lang } = useLang();
  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const element = host.current;
    if (!element) return;
    void import("./scene").then(({ mountScene }) => {
      if (!cancelled) dispose = mountScene(element);
    }).catch(() => { /* Static artwork remains available without WebGL. */ });
    return () => { cancelled = true; dispose?.(); };
  }, []);
  return (
    <section className="exocell-d29-v2 relative isolate overflow-hidden" dir={lang === "he" ? "rtl" : "ltr"}>
      <div className="exocell-d29-v2__atmosphere" aria-hidden="true" />
      <div ref={host} className="exocell-d29-v2__scene" aria-hidden="true" />
      <div className="exocell-d29-v2__layout grid grid-cols-1 items-center gap-10 px-6 py-20 md:grid-cols-2 md:px-12 lg:px-20">
        <div className="exocell-d29-v2__visual">
          <div className="exocell-d29-v2__fallback" aria-hidden="true"><span>Ⅿ</span><strong>EXOCELL<small>MASK</small></strong><em>Your Second Skin<br />For Exo Bio-Regeneration</em></div>
          <EditableText as="p" translationKey="component_d29a97c698b0d48fe434a0247f825882.caption" className="exocell-d29-v2__caption" />
        </div>
        <div className="exocell-d29-v2__copy">
          <EditableText as="p" translationKey="component_d29a97c698b0d48fe434a0247f825882.eyebrow" className="exocell-d29-v2__eyebrow" />
          <EditableText as="h2" translationKey="component_d29a97c698b0d48fe434a0247f825882.title" className="exocell-d29-v2__title" />
          <EditableText as="p" translationKey="component_d29a97c698b0d48fe434a0247f825882.subtitle" className="exocell-d29-v2__subtitle" />
          <EditableText as="p" translationKey="data.products.products.exocell-mask.description" className="exocell-d29-v2__description" />
          <div className="exocell-d29-v2__benefits">
            <EditableText as="span" translationKey="data.products.products.exocell-mask.highlights.0" />
            <EditableText as="span" translationKey="data.products.products.exocell-mask.highlights.1" />
            <EditableText as="span" translationKey="data.products.products.exocell-mask.highlights.2" />
          </div>
          <div className="exocell-d29-v2__actions">
            <Link to="/product/exocell-mask"><EditableText as="span" translationKey="component_d29a97c698b0d48fe434a0247f825882.details" /><span aria-hidden="true"> ↗</span></Link>
            <a href="#contact"><EditableText as="span" translationKey="component_d29a97c698b0d48fe434a0247f825882.contact" /></a>
          </div>
        </div>
      </div>
    </section>
  );
}
