import { cleanup, fireEvent, render, screen, act, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@i18n/i18n";
import { Component } from "./Component";
import { Component as PublicComponent } from "../index";
import { createEnvelopeScene } from "./envelopeScene";
import { DEFAULT_LIGHT_SETTINGS } from "./lightSettings";
import { envelopePose } from "./envelopeMotion";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { readFileSync } from "node:fs";
vi.mock("./envelopeScene", () => ({ createEnvelopeScene: vi.fn(() => null) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
it("sizes the section including padding to 100vh and lets the stage use the remaining height", () => {
  const stylesheet = document.createElement("style");
  stylesheet.textContent = readFileSync("src/app/components/SpecialistsInvitation/v51/Component.css", "utf8")
    + readFileSync("src/app/components/SpecialistsInvitation/v35/Component.css", "utf8");
  document.head.append(stylesheet);
  try {
    const view = render(<LanguageProvider><Component /></LanguageProvider>);
    const section = view.container.querySelector("section")!;
    expect(getComputedStyle(section.querySelector(".mito-invitation-v51__card")!).transition).toBe("none");
    expect(getComputedStyle(section.querySelector(".mito-invitation-v51__card")!).animation).toBe("none");
    const comparisonForm = section.querySelector(".mito-invitation-v51__card")!;
    comparisonForm.setAttribute("data-visible", "true");
    expect(getComputedStyle(comparisonForm).opacity).toBe("0.5");
    expect(getComputedStyle(section).height).toBe("100vh");
    expect(getComputedStyle(section).boxSizing).toBe("border-box");
    expect(getComputedStyle(section).paddingTop).toBe("0px");
    expect(getComputedStyle(section).paddingBottom).toBe("0px");
    expect(getComputedStyle(section).gridTemplateRows).toBe("minmax(0, 1fr)");
    expect(getComputedStyle(section.querySelector(".mito-invitation-v51__stage")!).height).toBe("100%");
  } finally {
    stylesheet.remove();
  }
});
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
  expect(envelopePose(0).flap).toBeCloseTo(Math.PI / 15);
  expect(envelopePose(0.25).flap).toBeGreaterThan(2);
  expect(envelopePose(0.25).cardY).toBe(0);
  expect(envelopePose(0.6).cardY).toBeGreaterThan(2);
  expect(envelopePose(1)).toMatchObject({ cardY: 0, cardZ: 1.4, envelopeY: 0 });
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

it("keeps the measured form mounted and unavailable until the card arrives, then reveals the same element", () => {
  vi.useFakeTimers();
  const view = render(<LanguageProvider><Component /></LanguageProvider>);
  const formCard = view.container.querySelector(".mito-invitation-v51__card");
  expect(formCard).toHaveAttribute("aria-hidden", "true");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /open|открыть|פתיחת/i }));
  act(() => vi.advanceTimersByTime(3400));
  expect(view.container.querySelector(".mito-invitation-v51__card")).toBe(formCard);
  expect(formCard).toHaveAttribute("aria-hidden", "false");
  expect(screen.getAllByRole("textbox")).toHaveLength(3);
});


it("reveals the form only after the WebGL animation confirms it has reached the measured destination", async () => {
  const graphics = { setLight: vi.fn(), open: vi.fn(), dispose: vi.fn() };
  vi.mocked(createEnvelopeScene).mockReturnValueOnce(graphics);
  const view = render(<LanguageProvider><Component /></LanguageProvider>);
  await waitFor(() => expect(view.container.querySelector(".mito-invitation-v51__fallback")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /open|открыть|פתיחת/i }));
  expect(graphics.open).toHaveBeenCalledOnce();
  expect(graphics.setLight).toHaveBeenCalledWith(DEFAULT_LIGHT_SETTINGS);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect([...view.container.querySelectorAll(".mito-invitation-v51__card input")]).toHaveLength(3);
  view.container.querySelectorAll(".mito-invitation-v51__card input").forEach((input) => expect(input).toBeDisabled());
  act(() => graphics.open.mock.calls[0][1]());
  expect(screen.getAllByRole("textbox")).toHaveLength(3);
  view.unmount();
  expect(graphics.dispose).toHaveBeenCalledOnce();
});
