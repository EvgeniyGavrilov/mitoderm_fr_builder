import { saveTextLighting } from "./saveTextLighting";
import { useState } from "react";
import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { ComponentDictionaryContext } from "@i18n/componentDictionary";
import { useTextEditingEnabled } from "@app/versioning/EditingContext";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { TextLightControls } from "./TextLightControls";
import { DEFAULT_TEXT_LIGHT, type TextLightSettings } from "./textLightSettings";
import { dictionary } from "./Component.dict";
import { Component } from "./Component";
import { createEnvelopeScene } from "./envelopeScene";
vi.mock("@app/versioning/EditingContext", async original => ({ ...await original<typeof import("@app/versioning/EditingContext")>(), useTextEditingEnabled: vi.fn(() => true) }));
vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: vi.fn(() => true) }));
vi.mock("./saveTextLighting", () => ({ saveTextLighting: vi.fn() }));
vi.mock("./envelopeScene", () => ({ createEnvelopeScene: vi.fn(() => null) }));
// Lighting persistence is tested independently of editor navigation.
vi.mock('@app/scene-animation/SceneEditor', () => ({ SceneEditor: ({ renderObjectSettings }: { renderObjectSettings(id: string): import('react').ReactNode }) => <>{renderObjectSettings('welcome')}{renderObjectSettings('light')}</> }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(useTextEditingEnabled).mockReturnValue(true); vi.mocked(useEditorAuthenticated).mockReturnValue(true); });
afterEach(cleanup);
function Harness({ enabled = true }: { enabled?: boolean }) {
  const [settings, setSettings] = useState<TextLightSettings>({ ...DEFAULT_TEXT_LIGHT });
  return <ComponentDictionaryContext.Provider value={dictionary}><TextLightControls settings={settings} onChange={setSettings} enabled={enabled} /></ComponentDictionaryContext.Provider>;
}
it.each(["public", "signed-out"])("hides text tools for %s viewers", mode => {
  if (mode === "public") vi.mocked(useTextEditingEnabled).mockReturnValue(false);
  else vi.mocked(useEditorAuthenticated).mockReturnValue(false);
  const view = renderWithLanguage(<Harness />);
  expect(view.component.queryByText("Text lighting")).not.toBeInTheDocument();
});
it("edits text presets, preserves settings through languages and resets text alone", async () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  expect(view.component.getByText("Text lighting").closest("details")).toHaveAttribute("open");
  fireEvent.click(view.component.getByRole("button", { name: "Diffuse light" }));
  expect(view.component.getByRole("slider", { name: "Glow spread" })).toHaveValue("0.09");
  fireEvent.click(view.component.getByRole("button", { name: "Cool · 9000 K" }));
  expect(view.component.getByLabelText("Filament color")).toHaveValue("#d6e4ff");
  await view.switchLanguage("ru");
  expect(view.component.getByRole("slider", { name: "Рассеивание свечения" })).toHaveValue("0.09");
  await view.switchLanguage("he");
  expect(view.component.getByRole("slider", { name: "פיזור הזוהר" })).toHaveValue("0.09");
  fireEvent.click(view.component.getByRole("button", { name: "איפוס תאורת הטקסט" }));
  expect(view.component.getByRole("slider", { name: "פיזור הזוהר" })).toHaveValue(String(DEFAULT_TEXT_LIGHT.diffusion));
});
it("disables text controls without WebGL", () => {
  const view = renderWithLanguage(<Harness enabled={false} />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  for (const slider of view.component.getAllByRole("slider")) expect(slider).toBeDisabled();
});
it("keeps scene and text lighting independent in the actual component", async () => {
  const scene = { setLight: vi.fn(), setTextLight: vi.fn(), open: vi.fn(), dispose: vi.fn() };
  vi.mocked(createEnvelopeScene).mockReturnValueOnce(scene);
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><Component /></ComponentDictionaryContext.Provider>);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  await waitFor(() => expect(scene.setTextLight).toHaveBeenCalled());
  scene.setLight.mockClear(); scene.setTextLight.mockClear();
  fireEvent.change(view.component.getByRole("slider", { name: "Filament brightness" }), { target: { value: "1.7" } });
  await waitFor(() => expect(scene.setTextLight).toHaveBeenCalledWith(expect.objectContaining({ intensity: 1.7 })));
  expect(scene.setLight).not.toHaveBeenCalled();
  scene.setTextLight.mockClear();
  fireEvent.click(view.component.getByText("Scene lighting"));
  fireEvent.change(view.component.getByRole("slider", { name: "Intensity" }), { target: { value: "350" } });
  await waitFor(() => expect(scene.setLight).toHaveBeenCalledWith(expect.objectContaining({ intensity: 350 })));
  expect(scene.setTextLight).not.toHaveBeenCalled();
});

it("adjusts distortion independently and resets it with text settings", () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  const slider = view.component.getByRole("slider", { name: "Distortion (px)" });
  expect(slider).toHaveValue(String(DEFAULT_TEXT_LIGHT.distortion));
  fireEvent.change(slider, { target: { value: "0" } });
  expect(slider).toHaveValue("0");
  fireEvent.click(view.component.getByRole("button", { name: "Reset text lighting" }));
  expect(slider).toHaveValue(String(DEFAULT_TEXT_LIGHT.distortion));
});

it("selects casing and text size without resetting light settings", () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  fireEvent.change(view.component.getByRole("slider", { name: "Filament brightness" }), { target: { value: "1.7" } });
  for (const name of ["UPPERCASE", "Title case", "lowercase"]) {
    fireEvent.click(view.component.getByRole("button", { name }));
    expect(view.component.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
  const size = view.component.getByRole("slider", { name: "Text size (%)" });
  fireEvent.change(size, { target: { value: "75" } });
  expect(size).toHaveValue("75");
  expect(view.component.getByRole("slider", { name: "Filament brightness" })).toHaveValue("1.7");
  fireEvent.click(view.component.getByRole("button", { name: "Reset text lighting" }));
  expect(size).toHaveValue("100");
});

it("moves text on all axes, keeps offsets across languages and resets position alone", async () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  fireEvent.change(view.component.getByRole("slider", { name: "Filament brightness" }), { target: { value: "1.7" } });
  for (const [name, value] of [["Position X", "2"], ["Position Y", "3"], ["Position Z", "-2"]]) {
    const slider = view.component.getByRole("slider", { name });
    expect(slider).toHaveValue("0");
    fireEvent.change(slider, { target: { value } });
    expect(slider).toHaveValue(value);
  }
  await view.switchLanguage("ru");
  expect(view.component.getByRole("slider", { name: "Положение X" })).toHaveValue("2");
  fireEvent.click(view.component.getByRole("button", { name: "Сбросить положение" }));
  for (const axis of ["X", "Y", "Z"]) expect(view.component.getByRole("slider", { name: `Положение ${axis}` })).toHaveValue("0");
  expect(view.component.getByRole("slider", { name: "Яркость нитей" })).toHaveValue("1.7");
});

it("toggles optional extra light without changing filament brightness", () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  const checkbox = view.component.getByRole("checkbox", { name: "Extra light around letters" });
  expect(checkbox).not.toBeChecked();
  fireEvent.click(checkbox); expect(checkbox).toBeChecked();
  expect(view.component.getByRole("slider", { name: "Filament brightness" })).toHaveValue("1");
  fireEvent.click(checkbox); expect(checkbox).not.toBeChecked();
});

it("lets the editor compare filament lighting on and off independently of extra lamps", () => {
  const view = renderWithLanguage(<Harness />);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  const calculation = view.component.getByRole("checkbox", { name: "Calculate light from filaments" });
  expect(calculation).toBeChecked();
  fireEvent.click(calculation); expect(calculation).not.toBeChecked();
  expect(view.component.getByRole("checkbox", { name: "Extra light around letters" })).not.toBeChecked();
  fireEvent.click(calculation); expect(calculation).toBeChecked();
});

it.each(["saved", "error", "conflict"])("saves welcome settings with %s feedback and never changes the scene light", async result => {
  const graphics = { setLight: vi.fn(), setTextLight: vi.fn(), open: vi.fn(), dispose: vi.fn() };
  vi.mocked(createEnvelopeScene).mockReturnValueOnce(graphics);
  if (result === "saved") vi.mocked(saveTextLighting).mockResolvedValueOnce(undefined);
  else vi.mocked(saveTextLighting).mockRejectedValueOnce(new Error(result));
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><Component /></ComponentDictionaryContext.Provider>);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  await waitFor(() => expect(graphics.setTextLight).toHaveBeenCalled());
  graphics.setLight.mockClear();
  const button = view.component.getByRole("button", { name: "FIX SETTINGS" });
  expect(button).toBeDisabled();
  fireEvent.change(view.component.getByRole("slider", { name: "Position X" }), { target: { value: "2" } });
  expect(button).toBeEnabled(); fireEvent.click(button);
  await waitFor(() => expect(saveTextLighting).toHaveBeenCalled());
  expect(vi.mocked(saveTextLighting).mock.calls[0][0]).toEqual(expect.objectContaining({ positionX: 2 }));
  await waitFor(() => expect(view.component.getByRole("status")).toBeInTheDocument());
  if (result === "saved") {
    expect(view.component.getByRole("status")).toHaveTextContent("WELCOME settings saved");
    expect(button).toBeDisabled();
  } else expect(button).toBeEnabled();
  expect(graphics.setLight).not.toHaveBeenCalled();
});

it("aborts an in-flight text save on unmount", async () => {
  vi.mocked(createEnvelopeScene).mockReturnValueOnce({ setLight: vi.fn(), setTextLight: vi.fn(), open: vi.fn(), dispose: vi.fn() });
  vi.mocked(saveTextLighting).mockImplementationOnce(() => new Promise(() => {}));
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><Component /></ComponentDictionaryContext.Provider>);
  expect(view.component.getByText("Text lighting").closest("details")).not.toHaveAttribute("open");
  fireEvent.click(view.component.getByText("Text lighting"));
  await waitFor(() => expect(view.component.getByRole("slider", { name: "Position X" })).toBeEnabled());
  fireEvent.change(view.component.getByRole("slider", { name: "Position X" }), { target: { value: "2" } });
  fireEvent.click(view.component.getByRole("button", { name: "FIX SETTINGS" }));
  const signal = vi.mocked(saveTextLighting).mock.calls[0][2];
  cleanup(); expect(signal.aborted).toBe(true);
});
