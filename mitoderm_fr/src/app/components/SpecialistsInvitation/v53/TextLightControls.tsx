import type { SaveState } from "./saveLighting";
import { useId } from "react";
import { EditableText } from "@app/versioning/EditableText";
import { EditingAvailabilityProvider, useTextEditingEnabled } from "@app/versioning/EditingContext";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { LIGHT_SPECTRUM } from "./LightControls";
import { DEFAULT_TEXT_LIGHT, type TextLightSettings } from "./textLightSettings";

const positions = [
  ["positionX", -5, 5, "SpecialistsInvitation.textLight.positionX"],
  ["positionY", -3, 8, "SpecialistsInvitation.textLight.positionY"],
  ["positionZ", -6, 6, "SpecialistsInvitation.textLight.positionZ"],
] as const;
const sliders = [
  ["fontSize", 50, 150, 1, "SpecialistsInvitation.textLight.fontSize"],
  ["distortion", 0, 4, .05, "SpecialistsInvitation.textLight.distortion"],
  ["intensity", 0, 2, .01, "SpecialistsInvitation.textLight.intensity"],
  ["glow", 0, 2, .01, "SpecialistsInvitation.textLight.glow"],
  ["diffusion", .008, .12, .001, "SpecialistsInvitation.textLight.diffusion"],
] as const;
export function TextLightControls({ settings, onChange, enabled, onSave, saveState = "idle", dirty = false, savedSettings = DEFAULT_TEXT_LIGHT }: {
  settings: TextLightSettings; onChange: (settings: TextLightSettings) => void; enabled: boolean;
  onSave?: () => void; saveState?: SaveState; dirty?: boolean; savedSettings?: TextLightSettings;
}) {
  const id = useId();
  const editing = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  return <EditingAvailabilityProvider value={false}><details open className="version-tools-row mito-light-controls mito-text-light-controls" aria-labelledby={`${id}-title`}>
    <EditableText as="summary" id={`${id}-title`} translationKey="SpecialistsInvitation.textLight.title" />
    <fieldset disabled={!enabled}>
      <label className="mito-text-light-controls__checkbox">
        <input type="checkbox" checked={settings.filamentLighting ?? true} onChange={event => onChange({ ...settings, filamentLighting: event.target.checked })} />
        <EditableText as="span" translationKey="SpecialistsInvitation.textLight.filamentLighting" />
      </label>
      <label className="mito-text-light-controls__checkbox">
        <input type="checkbox" checked={settings.extraLight ?? false} onChange={event => onChange({ ...settings, extraLight: event.target.checked })} />
        <EditableText as="span" translationKey="SpecialistsInvitation.textLight.extraLight" />
      </label>
      <EditableText as="p" className="mito-light-controls__caption" translationKey="SpecialistsInvitation.textLight.position" />
      {positions.map(([key, min, max, translationKey]) => <label key={key} htmlFor={`${id}-${key}`}>
        <span><EditableText as="span" translationKey={translationKey} /><output aria-hidden="true">{Number((settings[key] ?? 0).toFixed(2))}</output></span>
        <input id={`${id}-${key}`} type="range" min={min} max={max} step={.05} value={settings[key] ?? 0} onChange={event => onChange({ ...settings, [key]: Number(event.target.value) })} />
      </label>)}
      <EditableText as="button" type="button" translationKey="SpecialistsInvitation.textLight.resetPosition" onClick={() => onChange({ ...settings, positionX: 0, positionY: 0, positionZ: 0 })} />
      <EditableText as="p" className="mito-light-controls__caption" translationKey="SpecialistsInvitation.textLight.case" />
      <div className="mito-light-controls__presets">
        {([
          ["upper", "SpecialistsInvitation.textLight.upper"],
          ["lower", "SpecialistsInvitation.textLight.lower"],
          ["title", "SpecialistsInvitation.textLight.titleCase"],
        ] as const).map(([letterCase, translationKey]) => <EditableText
          key={letterCase} as="button" type="button"
          translationKey={translationKey}
          aria-pressed={(settings.letterCase ?? DEFAULT_TEXT_LIGHT.letterCase) === letterCase}
          onClick={() => onChange({ ...settings, letterCase })} />)}
      </div>
      <div className="mito-light-controls__presets">
        <EditableText as="button" type="button" translationKey="SpecialistsInvitation.light.diffuse" onClick={() => onChange({ ...settings, diffusion: .09, glow: .65 })} />
        <EditableText as="button" type="button" translationKey="SpecialistsInvitation.light.focused" onClick={() => onChange({ ...settings, diffusion: .018, glow: .3 })} />
      </div>
      {sliders.map(([key, min, max, step, translationKey]) => <label key={key} htmlFor={`${id}-${key}`}>
        <span><EditableText as="span" translationKey={translationKey} /><output aria-hidden="true">{Number((settings[key] ?? DEFAULT_TEXT_LIGHT[key]).toFixed(3))}</output></span>
        <input id={`${id}-${key}`} type="range" min={min} max={max} step={step} value={settings[key] ?? DEFAULT_TEXT_LIGHT[key]} onChange={event => onChange({ ...settings, [key]: Number(event.target.value) })} />
      </label>)}
      <EditableText as="p" className="mito-light-controls__caption" translationKey="SpecialistsInvitation.light.spectrum" />
      <div className="mito-light-controls__spectrum">
        {LIGHT_SPECTRUM.map(([name, color, translationKey]) => <button key={name} type="button" aria-pressed={settings.color.toLowerCase() === color} onClick={() => onChange({ ...settings, color })}>
          <i aria-hidden="true" style={{ backgroundColor: color }} /><EditableText as="span" translationKey={translationKey} />
        </button>)}
      </div>
      <label><EditableText as="span" translationKey="SpecialistsInvitation.textLight.color" /><input type="color" value={settings.color} onChange={event => onChange({ ...settings, color: event.target.value })} /></label>
      <EditableText as="button" type="button" translationKey="SpecialistsInvitation.textLight.reset" onClick={() => onChange({ ...savedSettings })} />
      <EditableText as="button" type="button" disabled={!onSave || !dirty || saveState === "saving"} onClick={onSave}
        translationKey={saveState === "saving" ? "SpecialistsInvitation.light.saving" : "SpecialistsInvitation.textLight.save"} />
    </fieldset>
    {saveState !== "idle" && saveState !== "saving" && <EditableText as="p" role="status" translationKey={
      saveState === "saved" ? "SpecialistsInvitation.textLight.saved" :
      saveState === "conflict" ? "SpecialistsInvitation.light.conflict" : "SpecialistsInvitation.light.error"} />}
    <EditableText as="p" translationKey={enabled ? "SpecialistsInvitation.textLight.note" : "SpecialistsInvitation.light.unavailable"} />
  </details></EditingAvailabilityProvider>;
}
