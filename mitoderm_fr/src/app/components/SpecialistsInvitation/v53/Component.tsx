import sceneDocument from './scene.json';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { useEffect, useRef, useState } from "react";
import { migrateHeaderStart } from "@app/scene-animation/presets";
import { SceneEditor } from "@app/scene-animation/SceneEditor";
import type { SceneEditorAPI } from "@app/scene-animation/sceneBridge";
import type { SceneProject } from "@app/scene-animation/model";
import sceneProject from "./scene-animations.json";
import { EditableText } from "@app/versioning/EditableText";
import { EditableInput } from "@app/versioning/EditableInput";
import type { EnvelopeScene } from "./envelopeScene";
import { TextLightControls } from "./TextLightControls";
import { saveTextLighting } from "./saveTextLighting";
import { normalizeTextLight, DEFAULT_TEXT_LIGHT, type TextLightSettings } from "./textLightSettings";
import { LightControls } from "./LightControls";
import { saveLighting, type SaveState } from "./saveLighting";
import { DEFAULT_LIGHT_SETTINGS } from "./lightSettings";
import "./Component.css";

const initialScene = readSceneDefinition(sceneDocument);

export function Component({ id }: { id?: string } = {}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<EnvelopeScene | null>(null);
  const formCard = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const saveRequest = useRef<AbortController | null>(null);
  const [savedLight, setSavedLight] = useState({ ...DEFAULT_LIGHT_SETTINGS, ...initialScene.objectSettings?.light } as typeof DEFAULT_LIGHT_SETTINGS);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const textSaveRequest = useRef<AbortController | null>(null);
  const [savedText, setSavedText] = useState(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, ...initialScene.objectSettings?.welcome } as TextLightSettings));
  const [textSaveState, setTextSaveState] = useState<SaveState>("idle");
  const [textLight, setTextLight] = useState<TextLightSettings>(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, ...initialScene.objectSettings?.welcome } as TextLightSettings));
  const [lightSettings, setLightSettings] = useState({ ...DEFAULT_LIGHT_SETTINGS, ...initialScene.objectSettings?.light } as typeof DEFAULT_LIGHT_SETTINGS);
  const [launcherHost, setLauncherHost] = useState<HTMLDivElement | null>(null);
  const [editorApi, setEditorApi] = useState<SceneEditorAPI>();
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  const [webgl, setWebgl] = useState(false);
  useEffect(() => {
    let disposed = false;
    import("./envelopeScene").then(({ createEnvelopeScene }) => {
      if (disposed || !host.current || !stage.current || !formCard.current) return;
      scene.current = createEnvelopeScene(host.current, stage.current, formCard.current);
      setWebgl(Boolean(scene.current));
      setEditorApi(scene.current?.editor);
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
  useEffect(() => { scene.current?.setLight(lightSettings); }, [lightSettings, webgl]);
  useEffect(() => { scene.current?.setTextLight?.(textLight); }, [textLight, webgl]);
  useEffect(() => () => { saveRequest.current?.abort(); textSaveRequest.current?.abort(); }, []);
  async function fixLighting() {
    if (saveRequest.current) return;
    const controller = new AbortController(); saveRequest.current = controller;
    const snapshot = { ...lightSettings }; setSaveState("saving");
    try {
      await saveLighting(snapshot, savedLight, controller.signal);
      if (!controller.signal.aborted) { setSavedLight(snapshot); setSaveState("saved"); }
    } catch (error) {
      if (!controller.signal.aborted) setSaveState(error instanceof Error && error.message === "conflict" ? "conflict" : "error");
    } finally { if (saveRequest.current === controller) saveRequest.current = null; }
  }

  async function fixTextSettings() {
    if (textSaveRequest.current) return;
    const controller = new AbortController(); textSaveRequest.current = controller;
    const snapshot = normalizeTextLight(textLight); setTextSaveState("saving");
    try {
      await saveTextLighting(snapshot, normalizeTextLight(savedText), controller.signal);
      if (!controller.signal.aborted) { setSavedText(snapshot); setTextSaveState("saved"); }
    } catch (error) {
      if (!controller.signal.aborted) setTextSaveState(error instanceof Error && error.message === "conflict" ? "conflict" : "error");
    } finally { if (textSaveRequest.current === controller) textSaveRequest.current = null; }
  }
  const normalizedText = normalizeTextLight(textLight);
  const textDirty = (Object.keys(savedText) as (keyof typeof savedText)[]).some(key => normalizedText[key] !== savedText[key]);

  useEffect(() => { if (ready) firstField.current?.focus({ preventScroll: true }); }, [ready]);
  return (
    <section id={id} className="mito-invitation-v51 mito-invitation-v51--v51 mito-invitation-v51--v36 mito-invitation-v51--v17 mito-invitation-v51--v18 mito-invitation-v51--v19 mito-invitation-v51--v23" data-open={opened} data-scene-anchor="specialists-invitation" aria-label="MITODERM">
      <div ref={setLauncherHost} className="mito-invitation-v53__scene-editor-launcher" data-editor-tools />
      {launcherHost && <SceneEditor document={sceneDocument} launcherHost={launcherHost} api={editorApi} storageKey="mitoderm:SpecialistsInvitation:v53:animations" initialProjectRevision="header-to-footer-circle-v2" migrateInitialProject={migrateHeaderStart} initialProject={sceneProject as SceneProject}
        source={{ componentId: 'SpecialistsInvitation', version: 'v53', sourceFile: 'src/app/components/SpecialistsInvitation/v53/scene.json' }}
        renderObjectSettings={objectId => objectId === 'welcome' ? <TextLightControls settings={textLight} onChange={settings => { setTextLight(settings); if (textSaveState !== 'saving') setTextSaveState('idle'); }} enabled={webgl}
          onSave={fixTextSettings} saveState={textSaveState} dirty={textDirty} savedSettings={savedText} />
          : objectId === 'light' ? <LightControls settings={lightSettings} onChange={settings => { setLightSettings(settings); if (saveState !== 'saving') setSaveState('idle'); }} enabled={webgl} onSave={fixLighting} saveState={saveState} savedSettings={savedLight} dirty={(Object.keys(savedLight) as (keyof typeof savedLight)[]).some(key => lightSettings[key] !== savedLight[key])} /> : null} />}
      <EditableText as="p" className="mito-invitation-v51__eyebrow" translationKey="SpecialistsInvitation.kicker" />
      <div className="mito-invitation-v51__canvas" ref={host} aria-hidden="true" />
      <div className="mito-invitation-v51__stage" ref={stage}>
        {!webgl && !ready && <div className="mito-invitation-v51__fallback" aria-hidden="true"><span>MITODERM</span></div>}
        {!opened && <EditableText as="button" type="button" className="mito-invitation-v51__trigger" onClick={() => setOpened(true)} translationKey="SpecialistsInvitation.open" />}
        <div className="mito-invitation-v51__card" style={{ animation: "none", transition: "none", transform: "none" }} ref={formCard} data-visible={ready} aria-hidden={!ready}>
          <span className="mito-invitation-v51__brand">MITODERM</span>
          <EditableText as="h2" translationKey="SpecialistsInvitation.title" />
          <form onSubmit={(event) => event.preventDefault()}>
            <label><EditableText as="span" translationKey="SpecialistsInvitation.name" /><EditableInput disabled={!ready} ref={firstField} name="name" autoComplete="name" /></label>
            <label><EditableText as="span" translationKey="SpecialistsInvitation.email" /><EditableInput disabled={!ready} name="email" type="email" autoComplete="email" dir="ltr" /></label>
            <label><EditableText as="span" translationKey="SpecialistsInvitation.phone" /><EditableInput disabled={!ready} name="phone" type="tel" autoComplete="tel" dir="ltr" /></label>
          </form>
          <EditableText as="p" className="mito-invitation-v51__note" translationKey="SpecialistsInvitation.note" />
        </div>
      </div>
      <EditableText as="p" className="mito-invitation-v51__hint" aria-live="polite" translationKey={ready ? "SpecialistsInvitation.hint" : "SpecialistsInvitation.open"} />
    </section>
  );
}
