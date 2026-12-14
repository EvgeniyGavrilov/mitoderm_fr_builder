import { expect, it } from "vitest";
import { Component as Navbar } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Navbar", source);

const links = [
  ["nav.collection", "/#collection"], ["nav.specialists", "/specialists"],
  ["nav.journal", "/journal"], ["nav.events", "/events"], ["nav.mitocard", "/mitocard"], ["nav.partner", "/#contact"],
] as const;

it("Navbar: translates all desktop links", async () => {
  const view = renderWithLanguage(<Navbar />);
  await languageCycle(view, (lang) => {
    for (const [key, href] of links) checks.role(view.target, lang, key, "link", href, 1);
  });
});

it("Navbar: translates every link while the mobile menu stays open", async () => {
  const view = renderWithLanguage(<Navbar />);
  await view.user.click(view.component.getByRole("button", { name: "Toggle menu" }));
  await languageCycle(view, (lang) => {
    for (const [key, href] of links) checks.role(view.target, lang, key, "link", href, 2);
  });
});

it("Navbar: links to MitoCard on desktop and closes the mobile menu after navigation", async () => {
  const view = renderWithLanguage(<Navbar />);
  const desktopLink = view.component.getByRole("link", { name: "MitoCard" });
  expect(desktopLink).toHaveAttribute("href", "/mitocard");
  await view.user.click(view.component.getByRole("button", { name: "Toggle menu" }));
  const links = view.component.getAllByRole("link", { name: "MitoCard" });
  expect(links).toHaveLength(2);
  expect(links[1]).toHaveAttribute("href", "/mitocard");
  await view.user.click(links[1]);
  expect(view.component.getAllByRole("link", { name: "MitoCard" })).toHaveLength(1);
});
