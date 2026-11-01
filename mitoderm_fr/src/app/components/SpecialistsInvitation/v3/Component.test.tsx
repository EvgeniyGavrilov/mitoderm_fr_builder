import { cleanup, fireEvent, render, screen, act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@i18n/i18n";
import { Component } from "./Component";
import { Component as PublicComponent } from "../index";
import { envelopePose } from "./envelopeMotion";
import { renderWithLanguage } from "@test/renderWithLanguage";
vi.mock("./envelopeScene", () => ({ createEnvelopeScene: () => null }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
it.each([Component, PublicComponent])("opens with the keyboard-accessible control and reveals editable fields", (Target) => {
  vi.useFakeTimers();
  render(<LanguageProvider><Target /></LanguageProvider>);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /open|открыть|פתיחת/i }));
  act(() => vi.advanceTimersByTime(3500));
  const inputs = screen.getAllByRole("textbox");
  expect(inputs).toHaveLength(3);
  fireEvent.change(inputs[0], { target: { value: "Anna" } });
  expect(inputs[0]).toHaveValue("Anna");
  expect(screen.queryByRole("button", { name: /submit|отправить/i })).not.toBeInTheDocument();
});
it("opens the flap before lifting the card, then lowers it to the centre", () => {
  expect(envelopePose(0).flap).toBe(0);
  expect(envelopePose(0.25).flap).toBeGreaterThan(2);
  expect(envelopePose(0.25).cardY).toBe(0);
  expect(envelopePose(0.6).cardY).toBeGreaterThan(2);
  expect(envelopePose(1)).toMatchObject({ cardY: 0, cardZ: 1.4, envelopeY: -1.05 });
});

it("skips the delay for reduced motion and focuses the first field", () => {
  vi.useFakeTimers();
  const matchMedia = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const view = render(<LanguageProvider><Component /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: /open|открыть|פתיחת/i }));
  act(() => vi.advanceTimersByTime(0));
  expect(screen.getAllByRole("textbox")[0]).toHaveFocus();
  view.unmount();
  matchMedia.mockRestore();
});


it("cancels its reveal timer when unmounted during the opening", () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: false } as MediaQueryList);
  vi.useFakeTimers();
  const view = render(<LanguageProvider><Component /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: /open|открыть|פתיחת/i }));
  const pending = vi.getTimerCount();
  expect(pending).toBeGreaterThan(0);
  view.unmount();
  expect(vi.getTimerCount()).toBeLessThan(pending);
});

it("preserves entered details when switching between EN, RU and HE", async () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const view = renderWithLanguage(<PublicComponent />);
  await view.user.click(view.component.getByRole("button", { name: "Open your invitation" }));
  const name = await view.component.findByRole("textbox", { name: "Your name" });
  await view.user.type(name, "Anna");
  await view.switchLanguage("ru");
  expect(view.component.getByRole("textbox", { name: "Ваше имя" })).toHaveValue("Anna");
  await view.switchLanguage("he");
  expect(view.component.getByRole("textbox", { name: "השם שלך" })).toHaveValue("Anna");
  expect(document.documentElement.dir).toBe("rtl");
});
