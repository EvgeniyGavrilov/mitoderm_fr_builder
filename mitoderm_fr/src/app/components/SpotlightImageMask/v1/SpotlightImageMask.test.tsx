import { it, expect } from "vitest";
import { SpotlightImageMask } from "./SpotlightImageMask";
import source from "./SpotlightImageMask.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
translationChecks("SpotlightImageMask", source);

it("SpotlightImageMask: preserves its decorative canvas across language switches (no text keys)", async () => {
  const view = renderWithLanguage(<SpotlightImageMask imgBottomSrc="/test-bottom.png" imgTopSrc="/test-top.png" />);
  const canvas = view.target.querySelector("canvas");
  expect(canvas).toBeInTheDocument();
  await languageCycle(view, () => expect(view.target.querySelector("canvas")).toBe(canvas));
});
