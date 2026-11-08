import { useState } from "react";
import { cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { ComponentDictionaryContext } from "@i18n/componentDictionary";
import { useTextEditingEnabled } from "@app/versioning/EditingContext";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { Component } from "./Component";
// Lighting persistence is tested independently of editor navigation.
vi.mock('@app/scene-animation/SceneEditor', () => ({ SceneEditor: ({ renderObjectSettings }: { renderObjectSettings(id: string): import('react').ReactNode }) => <>{renderObjectSettings('welcome')}{renderObjectSettings('light')}</> }));
import { createEnvelopeScene } from "./envelopeScene";
import { saveLighting } from "./saveLighting";
import { LightControls } from "./LightControls";
import { dictionary } from "./Component.dict";
import { DEFAULT_LIGHT_SETTINGS } from "./lightSettings";
vi.mock("@app/versioning/EditingContext", async (original) => ({ ...await original<typeof import("@app/versioning/EditingContext")>(), useTextEditingEnabled: vi.fn(() => true) }));
vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: vi.fn(() => true) }));
vi.mock("./envelopeScene", () => ({ createEnvelopeScene: vi.fn(() => null) }));
vi.mock("./saveLighting", () => ({ saveLighting: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(useTextEditingEnabled).mockReturnValue(true); vi.mocked(useEditorAuthenticated).mockReturnValue(true); });
afterEach(cleanup);
function Harness({ enabled = true }: { enabled?: boolean }) {
  const [settings, setSettings] = useState({ ...DEFAULT_LIGHT_SETTINGS });
  return <ComponentDictionaryContext.Provider value={dictionary}><LightControls settings={settings} onChange={setSettings} enabled={enabled} /></ComponentDictionaryContext.Provider>;
}
it.each(["public", "signed-out"])("hides scene tools in %s mode", (mode) => {
  if (mode === "public") vi.mocked(useTextEditingEnabled).mockReturnValue(false);
  else vi.mocked(useEditorAuthenticated).mockReturnValue(false);
  const view = renderWithLanguage(<Harness />);
  expect(view.component.queryByText("Scene lighting")).not.toBeInTheDocument();
  expect(view.component.queryByRole("slider")).not.toBeInTheDocument();
});
it("edits controls, translates them without losing settings and resets the defaults", async () => {
  const view = renderWithLanguage(<Harness />);
  fireEvent.click(view.component.getByText("Scene lighting"));
  const intensity = view.component.getByRole("slider", { name: "Intensity" });
  fireEvent.change(intensity, { target: { value: "380" } });
  expect(intensity).toHaveValue("380");
  await view.switchLanguage("ru");
  expect(view.component.getByRole("button", { name: "Рассеянный свет" })).toBeEnabled();
  expect(view.component.getByRole("slider", { name: "Интенсивность" })).toHaveValue("380");
  await view.switchLanguage("he");
  expect(view.component.getByRole("button", { name: "אור מפוזר" })).toBeEnabled();
  expect(view.component.getByRole("slider", { name: "עוצמה" })).toHaveValue("380");
  fireEvent.click(view.component.getByRole("button", { name: "איפוס התאורה" }));
  expect(Number((view.component.getByRole("slider", { name: "עוצמה" }) as HTMLInputElement).value)).toBeCloseTo(DEFAULT_LIGHT_SETTINGS.intensity);
});
it("disables controls when WebGL is unavailable", () => {
  const view = renderWithLanguage(<Harness enabled={false} />);
  fireEvent.click(view.component.getByText("Scene lighting"));
  for (const slider of view.component.getAllByRole("slider")) expect(slider).toBeDisabled();
});


it.each(["saved", "conflict"])("fixes the current configuration and shows the real save result: %s", async (result) => {
  vi.mocked(createEnvelopeScene).mockReturnValueOnce({ setLight: vi.fn(), open: vi.fn(), dispose: vi.fn() });
  if (result === "saved") vi.mocked(saveLighting).mockResolvedValueOnce(undefined);
  else vi.mocked(saveLighting).mockRejectedValueOnce(new Error("conflict"));
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><Component /></ComponentDictionaryContext.Provider>);
  fireEvent.click(view.component.getByText("Scene lighting"));
  const intensity = view.component.getByRole("slider", { name: "Intensity" });
  await waitFor(() => expect(intensity).toBeEnabled());
  fireEvent.change(intensity, { target: { value: "380" } });
  fireEvent.click(within(view.component.getByText("Scene lighting").closest("details")!).getByRole("button", { name: "Cool · 9000 K" }));
  const save = view.component.getByRole("button", { name: "Fix lighting" });
  await view.user.click(save);
  await waitFor(() => expect(saveLighting).toHaveBeenCalledWith(expect.objectContaining({ intensity: 380, color: "#d6e4ff" }), DEFAULT_LIGHT_SETTINGS, expect.any(AbortSignal)));
  await waitFor(() => expect(view.component.getByRole("status")).toHaveTextContent(result === "saved" ? "Lighting saved" : "changed elsewhere"));
  expect(intensity).toHaveValue("380");
  if (result === "saved") expect(save).toBeDisabled();
  else expect(save).toBeEnabled();
});

it("applies diffuse and focused presets and spectrum colors through the existing settings", () => {
  const onChange = vi.fn();
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><LightControls settings={{ ...DEFAULT_LIGHT_SETTINGS }} onChange={onChange} enabled /></ComponentDictionaryContext.Provider>);
  fireEvent.click(view.component.getByText("Scene lighting"));
  fireEvent.click(view.component.getByRole("button", { name: "Diffuse light" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ beam: 65, softness: 1 }));
  fireEvent.click(view.component.getByRole("button", { name: "Focused light" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ beam: 25, softness: .15 }));
  fireEvent.click(view.component.getByRole("button", { name: "Warm · 2700 K" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ color: "#ffbf70" }));
  fireEvent.click(within(view.component.getByText("Scene lighting").closest("details")!).getByRole("button", { name: "Cool · 9000 K" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ color: "#d6e4ff" }));
});
