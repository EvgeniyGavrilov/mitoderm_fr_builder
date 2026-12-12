vi.mock("@app/auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));

import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { checkEditPermission, clearToken, TOKEN_KEY } from "@app/auth/api";
import { CTA as VersionedCTA, getCTADictionary } from "@components/CTA";
import { Footer } from "@components/Footer";
import { setComponentVersion } from "@app/versioning/versions";
import { dictionary as cTADictionary } from "./Component.dict";
import { dictionary as v2Dictionary } from "../v2/Component.dict";
import { Component as CTA } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("CTA", source);

beforeEach(async () => {
  setComponentVersion("CTA", "v2");
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
  await checkEditPermission();
});
afterEach(() => {
  clearToken();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();

it("CTA: translates all copy, placeholder and submit button without clearing input", async () => {
  const view = renderWithLanguage(<CTA />);
  await view.user.type(view.component.getByRole("textbox"), "test@example.com");
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["cta.kicker", "cta.title", "cta.desc"]);
    checks.placeholder(view.target, lang, "cta.placeholder");
    checks.role(view.target, lang, "cta.button", "button");
    expect(view.component.getByRole("textbox")).toHaveValue("test@example.com");
  });
});

it("CTA: translates the success state and keeps the form submitted", async () => {
  const view = renderWithLanguage(<CTA />);
  await view.user.type(view.component.getByRole("textbox"), "test@example.com");
  await view.user.click(view.component.getByRole("button", { name: dictionary["cta.button"].en }));
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["cta.thanks"]);
    expect(view.component.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

it("keeps the form for empty or invalid email and announces the valid local confirmation", async () => {
  const view = renderWithLanguage(<CTA />);
  const email = view.component.getByRole("textbox", { name: cTADictionary["cta.placeholder"].en });
  const button = view.component.getByRole("button", { name: cTADictionary["cta.button"].en });
  await view.user.click(button);
  expect(email).toBeInvalid();
  expect(view.component.queryByRole("status")).toBeNull();
  await view.user.type(email, "invalid-address");
  await view.user.click(button);
  expect(email).toBeInvalid();
  expect(view.component.queryByRole("status")).toBeNull();
  await view.user.clear(email);
  await view.user.type(email, "clinic@example.com");
  await view.user.click(button);
  expect(view.component.getByRole("status")).toHaveTextContent(cTADictionary["cta.thanks"].en);
});

it.each(["en", "ru", "he"] as const)("switches v1 ↔ v2 alongside Footer v4 in %s", (lang) => {
  setComponentVersion("Footer", "v4");
  setComponentVersion("CTA", "v1");
  const view = renderWithLanguage(<><main><VersionedCTA /></main><Footer /></>, { lang });
  const footer = view.component.getByRole("contentinfo");
  for (const version of ["v2", "v1", "v2"]) {
    act(() => setComponentVersion("CTA", version));
    expect(view.component.getByRole("heading", { name: cTADictionary["cta.title"][lang] })).toBeVisible();
    expect(document.documentElement).toHaveAttribute("dir", lang === "he" ? "rtl" : "ltr");
    expect(view.target.querySelector("#contact")).toBeInTheDocument();
    expect(view.target.querySelector(".mito-cta-v2") !== null).toBe(version === "v2");
    expect(view.component.getByRole("contentinfo")).toBe(footer);
    expect(footer).toHaveAttribute("data-version", "v4");
    if (version === "v2") expect(getCTADictionary()).toBe(v2Dictionary);
  }
});

it("offers v2 in the version selector and blocks submission during inspection", async () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  setComponentVersion("CTA", "v1");
  const view = renderWithLanguage(<VersionedCTA />);
  const contact = () => view.target.querySelector("#contact")!;
  fireEvent.pointerMove(contact(), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await view.user.selectOptions(screen.getByRole("combobox", { name: "Component version: CTA" }), "v2");
  expect(contact()).toHaveAttribute("data-version", "v2");
  fireEvent.pointerMove(contact(), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(view.component.getByRole("textbox")).toHaveAttribute("readonly");
  await view.user.click(view.component.getByRole("button", { name: cTADictionary["cta.button"].en }));
  expect(view.component.queryByRole("status")).toBeNull();
});

 it("renders the minimal v4 section with its contact anchor", () => {
  const view = renderWithLanguage(<CTA />);
  const section = view.target.querySelector("#contact");
  expect(section).toHaveAttribute("data-version", "v4");
  expect(section).toHaveAccessibleName(cTADictionary["cta.title"].en);
  expect(section?.querySelector("form")).toBeInTheDocument();
});
