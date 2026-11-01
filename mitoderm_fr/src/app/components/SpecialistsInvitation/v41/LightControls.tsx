import { useId } from "react";
import { EditableText } from "@app/versioning/EditableText";
import { EditingAvailabilityProvider, useTextEditingEnabled } from "@app/versioning/EditingContext";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import type { SaveState } from "./saveLighting";
import { DEFAULT_LIGHT_SETTINGS, type LightSettings } from "./lightSettings";

const sliders = [
  ["azimuth", -180, 180, 1], ["elevation", 5, 85, 1], ["distance", 3, 30, 0.1],
  ["targetX", -5, 5, 0.1], ["targetY", -5, 5, 0.1], ["targetZ", -5, 5, 0.1],
  ["intensity", 0, 600, 1], ["beam", 5, 85, 1], ["softness", 0, 1, 0.01],
] as const;
const labels = {
  azimuth: "SpecialistsInvitation.light.azimuth",
  elevation: "SpecialistsInvitation.light.elevation",
  distance: "SpecialistsInvitation.light.distance",
  targetX: "SpecialistsInvitation.light.targetX",
  targetY: "SpecialistsInvitation.light.targetY",
  targetZ: "SpecialistsInvitation.light.targetZ",
  intensity: "SpecialistsInvitation.light.intensity",
  beam: "SpecialistsInvitation.light.beam",
  softness: "SpecialistsInvitation.light.softness",
} as const;

export const LIGHT_SPECTRUM = [
  ["warm", "#ffbf70", "SpecialistsInvitation.light.warm"],
  ["neutral", "#ffe0b5", "SpecialistsInvitation.light.neutral"],
  ["daylight", "#fff9ef", "SpecialistsInvitation.light.daylight"],
  ["cool", "#d6e4ff", "SpecialistsInvitation.light.cool"],
] as const;

export function LightControls({ settings, onChange, enabled, onSave, saveState = "idle", dirty = false, savedSettings = DEFAULT_LIGHT_SETTINGS }: {
  settings: LightSettings; onChange: (settings: LightSettings) => void; enabled: boolean;
  onSave?: () => void; saveState?: SaveState; dirty?: boolean; savedSettings?: Readonly<LightSettings>;
}) {
  const id = useId();
  const editing = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  const renderSlider = ([key, min, max, step]: typeof sliders[number]) => <label key={key} htmlFor={`${id}-${key}`}>
    <span><EditableText as="span" translationKey={labels[key]} /><output aria-hidden="true">{Number(settings[key].toFixed(2))}</output></span>
    <input id={`${id}-${key}`} type="range" min={min} max={max} step={step} value={settings[key]} onChange={(event) => onChange({ ...settings, [key]: Number(event.target.value) })} />
  </label>;
  return <EditingAvailabilityProvider value={false}><details className="version-tools-row mito-light-controls" aria-labelledby={`${id}-title`}>
    <EditableText as="summary" id={`${id}-title`} translationKey="SpecialistsInvitation.light.title" />
    <fieldset disabled={!enabled}>
      <div className="mito-light-controls__presets">
        <EditableText as="button" type="button" onClick={() => onChange({ ...settings, beam: 65, softness: 1 })} translationKey="SpecialistsInvitation.light.diffuse" />
        <EditableText as="button" type="button" onClick={() => onChange({ ...settings, beam: 25, softness: .15 })} translationKey="SpecialistsInvitation.light.focused" />
      </div>
      {sliders.filter(([key]) => ["intensity", "beam", "softness"].includes(key)).map(renderSlider)}
      <EditableText as="p" className="mito-light-controls__caption" translationKey="SpecialistsInvitation.light.spectrum" />
      <div className="mito-light-controls__spectrum">
        {LIGHT_SPECTRUM.map(([name, color, translationKey]) => <button key={name} type="button" aria-pressed={settings.color.toLowerCase() === color} onClick={() => onChange({ ...settings, color })}>
          <i aria-hidden="true" style={{ backgroundColor: color }} /><EditableText as="span" translationKey={translationKey} />
        </button>)}
      </div>
      <label><EditableText as="span" translationKey="SpecialistsInvitation.light.color" />
        <input type="color" value={settings.color} onChange={(event) => onChange({ ...settings, color: event.target.value })} />
      </label>
      <details className="mito-light-controls__position">
        <EditableText as="summary" translationKey="SpecialistsInvitation.light.position" />
        <div>{sliders.filter(([key]) => !["intensity", "beam", "softness"].includes(key)).map(renderSlider)}</div>
      </details>
      <EditableText as="button" type="button" onClick={() => onChange({ ...savedSettings })} translationKey="SpecialistsInvitation.light.reset" />
      <EditableText as="button" type="button" disabled={!onSave || !dirty || saveState === "saving"} onClick={onSave}
        translationKey={saveState === "saving" ? "SpecialistsInvitation.light.saving" : "SpecialistsInvitation.light.save"} />
    </fieldset>
    {saveState !== "idle" && saveState !== "saving" && <EditableText as="p" role="status" translationKey={
      saveState === "saved" ? "SpecialistsInvitation.light.saved" :
      saveState === "conflict" ? "SpecialistsInvitation.light.conflict" : "SpecialistsInvitation.light.error"} />}
    <EditableText as="p" translationKey={enabled ? "SpecialistsInvitation.light.note" : "SpecialistsInvitation.light.unavailable"} />
  </details></EditingAvailabilityProvider>;
}
