import { it, expect } from "vitest";
import { Component as Logo } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
translationChecks("Logo", source);

it("Logo: keeps the brand image mounted when language changes (no dictionary keys)", async () => {
  const view = renderWithLanguage(<Logo />);
  const logo = view.component.getByRole("img", { name: "Mitoderm — Where Science Meets Beauty" });
  await languageCycle(view, () => {
    expect(view.component.getByRole("img", { name: "Mitoderm — Where Science Meets Beauty" })).toBe(logo);
  });
});
