import { it, expect } from "vitest";
import { ImageWithFallback } from "./ImageWithFallback";
import source from "./ImageWithFallback.tsx?raw";
import { useLang } from "@i18n/i18n";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
translationChecks("ImageWithFallback", source);
const description = { en: "Product photo", ru: "Фото продукта", he: "תמונת מוצר" };
function LocalizedImage() {
  const { tr } = useLang();
  return <ImageWithFallback src="/test-product.png" alt={tr(description)} />;
}
it("ImageWithFallback: forwards translated alt changes to the image", async () => {
  const view = renderWithLanguage(<LocalizedImage />);
  const image = view.component.getByRole("img");
  await languageCycle(view, (lang) => {
    expect(view.component.getByRole("img", { name: description[lang] })).toBe(image);
    expect(image).toHaveAttribute("src", "/test-product.png");
  });
});
