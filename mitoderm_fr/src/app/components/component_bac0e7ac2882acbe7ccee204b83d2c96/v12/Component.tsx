import { useEffect, useRef, useState } from "react";
import { EditableText } from "@app/versioning/EditableText";
import { EditableInput } from "@app/versioning/EditableInput";
import type { EnvelopeScene } from "./envelopeScene";
import "./Component.css";

export function Component() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<EnvelopeScene | null>(null);
  const formCard = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  const [webgl, setWebgl] = useState(false);
  useEffect(() => {
    let disposed = false;
    import("./envelopeScene").then(({ createEnvelopeScene }) => {
      if (disposed || !host.current || !stage.current || !formCard.current) return;
      scene.current = createEnvelopeScene(host.current, stage.current, formCard.current);
      setWebgl(Boolean(scene.current));
    }).catch(() => { /* The DOM envelope remains usable without WebGL. */ });
    return () => { disposed = true; scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => {
    if (!opened) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (scene.current) {
      scene.current.open(reduced, () => setReady(true));
      return;
    }
    const timer = window.setTimeout(() => setReady(true), reduced ? 0 : 3400);
    return () => window.clearTimeout(timer);
  }, [opened, webgl]);
  useEffect(() => { if (ready) firstField.current?.focus({ preventScroll: true }); }, [ready]);
  return (
    <section className="mito-envelope mito-envelope--v11" data-open={opened} aria-label="MITODERM">
      <EditableText as="p" className="mito-envelope__eyebrow" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.kicker" />
      <div className="mito-envelope__canvas" ref={host} aria-hidden="true" />
      <div className="mito-envelope__stage" ref={stage}>
        {!webgl && !ready && <div className="mito-envelope__fallback" aria-hidden="true"><span>MITODERM</span></div>}
        {!opened && <EditableText as="button" type="button" className="mito-envelope__trigger" onClick={() => setOpened(true)} translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.open" />}
        <div className="mito-envelope__card" ref={formCard} data-visible={ready} aria-hidden={!ready}>
          <span className="mito-envelope__brand">MITODERM</span>
          <EditableText as="h2" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.title" />
          <form onSubmit={(event) => event.preventDefault()}>
            <label><EditableText as="span" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.name" /><EditableInput disabled={!ready} ref={firstField} name="name" autoComplete="name" /></label>
            <label><EditableText as="span" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.email" /><EditableInput disabled={!ready} name="email" type="email" autoComplete="email" dir="ltr" /></label>
            <label><EditableText as="span" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.phone" /><EditableInput disabled={!ready} name="phone" type="tel" autoComplete="tel" dir="ltr" /></label>
          </form>
          <EditableText as="p" className="mito-envelope__note" translationKey="component_bac0e7ac2882acbe7ccee204b83d2c96.note" />
        </div>
      </div>
      <EditableText as="p" className="mito-envelope__hint" aria-live="polite" translationKey={ready ? "component_bac0e7ac2882acbe7ccee204b83d2c96.hint" : "component_bac0e7ac2882acbe7ccee204b83d2c96.open"} />
    </section>
  );
}
