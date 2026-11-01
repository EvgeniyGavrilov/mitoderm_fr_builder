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

export function LightControls({ settings, onChange, enabled, onSave, saveState = "idle", dirty = false, savedSettings = DEFAULT_LIGHT_SETTINGS }: {
  settings: LightSettings; onChange: (settings: LightSettings) => void; enabled: boolean;
  onSave?: () => void; saveState?: SaveState; dirty?: boolean; savedSettings?: Readonly<LightSettings>;
}) {
  const id = useId();
  const editing = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  return <EditingAvailabilityProvider value={false}><details className="version-tools-row mito-light-controls">
    <EditableText as="summary" translationKey="SpecialistsInvitation.light.title" />
    <fieldset disabled={!enabled}>
      {sliders.map(([key, min, max, step]) => <label key={key} htmlFor={`${id}-${key}`}>
        <span><EditableText as="span" translationKey={labels[key]} /><output aria-hidden="true">{Number(settings[key].toFixed(2))}</output></span>
        <input id={`${id}-${key}`} type="range" min={min} max={max} step={step} value={settings[key]} onChange={(event) => onChange({ ...settings, [key]: Number(event.target.value) })} />
      </label>)}
      <label><EditableText as="span" translationKey="SpecialistsInvitation.light.color" />
        <input type="color" value={settings.color} onChange={(event) => onChange({ ...settings, color: event.target.value })} />
      </label>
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
