vi.mock("@app/auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));

import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { checkEditPermission, TOKEN_KEY } from "@app/auth/api";
import { Footer as VersionedFooter, getFooterDictionary } from "@components/Footer";
import { dictionary as footerDictionary } from "./Component.dict";
import { footerFixtures } from "./Component.fixtures";
import { Component as Footer } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
import { setComponentVersion } from "@app/versioning/versions";

const checks = translationChecks("Footer", source);

import { productLines } from "@data/products";

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
});
afterEach(() => vi.unstubAllEnvs());

it.each(footerFixtures.filter(({ viewport }) => viewport.width === 390))(
  "switches the public Footer to v4 and back without losing $locale",
  ({ locale, props }) => {
    setComponentVersion("Footer", "v1");
    const view = renderWithLanguage(<VersionedFooter {...props} />, { lang: locale });
    const originalLinks = Array.from(view.target.querySelectorAll("a"), (link) => link.getAttribute("href"));
    for (const version of ["v4", "v1", "v4", "v2", "v4", "v3"]) {
      act(() => setComponentVersion("Footer", version));
      expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", version);
      expect(view.target.querySelector("[data-build-version]")?.closest("p")).toHaveTextContent("Mitoderm Ltd.");
      expect(document.documentElement).toHaveAttribute("lang", locale);
      expect(Array.from(view.target.querySelectorAll("a"), (link) => link.getAttribute("href"))).toEqual(originalLinks);
      if (version === "v4") expect(getFooterDictionary()).toBe(footerDictionary);
    }
  },
);

it("offers v4 in the selector and preserves editable text and external link security", async () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  setComponentVersion("Footer", "v1");
  const view = renderWithLanguage(<VersionedFooter />);
  fireEvent.pointerMove(view.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await view.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), "v4");
  expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v4");
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  await act(async () => { await checkEditPermission(); });
  const tagline = view.component.getByText(/Advanced exosome/);
  fireEvent.doubleClick(tagline);
  expect(tagline).toHaveClass("editable-text--active");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(tagline).not.toHaveClass("editable-text--active");
  for (const name of ["Instagram", "LinkedIn", "Facebook"]) {
    const link = view.component.getByRole("link", { name: `Mitoderm on ${name}` });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer noopener");
  }
  expect(view.target.querySelector(".mito-footer-v4__background")).toHaveAttribute("aria-hidden", "true");
});

it("Footer: translates every heading, legal/explore/company link and product line", async () => {
  setComponentVersion("Footer", "v4");
  const view = renderWithLanguage(<Footer />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["footer.tagline", "footer.rights"]);
    for (const key of ["footer.lines", "footer.explore", "footer.company"] as const)
      checks.role(view.target, lang, key, "heading");
    const links = [
      ["footer.privacy", "/privacy"],
      ["footer.terms", "/terms"],
      ["footer.cookies", "/cookies"],
      ["footer.accessibility", "/accessibility"],
      ["nav.specialists", "/specialists"],
      ["nav.journal", "/journal"],
      ["nav.events", "/events"],
      ["footer.science", "/#science"],
      ["footer.philosophy", "/#philosophy"],
      ["nav.partner", "/#contact"],
      ["footer.contact", "/#contact"],
    ] as const;
    for (const [key, href] of links) checks.role(view.target, lang, key, "link", href, 1);
    for (const line of productLines.filter((line) => !line.comingSoon)) {
      expect(view.component.getByRole("link", { name: line.name[lang] }))
        .toHaveAttribute("href", "/#line-" + line.id);
    }
  });
});
