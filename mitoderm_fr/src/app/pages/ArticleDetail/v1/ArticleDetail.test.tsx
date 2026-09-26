import { it, expect } from "vitest";
import { ArticleDetail } from "./ArticleDetail";
import source from "./ArticleDetail.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ArticleDetail", source);

import { vi } from "vitest";
import * as articleData from "@data/articles";
import { products } from "@data/products";
import type { DictKey } from "@i18n/dictionary";
import { localizedValues } from "@test/translationKeys";

it.each(articleData.articles)("ArticleDetail/$id: translates copy, content blocks, images and related cards", async (article) => {
  const view = renderWithLanguage(<ArticleDetail />, { route: "/journal/" + article.id, path: "/journal/:id" });
  await languageCycle(view, (lang) => {
    checks.role(view.target, lang, "journal.back", "link", "/journal");
    checks.role(view.target, lang, "cta.kicker", "link", "/#contact");
    checks.text(view.target, lang, ["journal.readtime", "journal.cta.title", "journal.cta.body", "journal.continue"]);
    if (!article.kicker) checks.text(view.target, lang, [("journal.cat." + article.category) as DictKey]);
    if (article.products?.length) {
      checks.text(view.target, lang, ["journal.featuredin"]);
      for (const id of article.products) {
        const product = products.find((p) => p.id === id)!;
        const card = view.target.querySelector<HTMLElement>('a[href="/product/' + id + '"]')!;
        expectLocalized(card, lang, [product.subtitle]);
      }
    }
    expectLocalized(view.target, lang, [article.title, article.date, ...(article.kicker ? [article.kicker] : []), ...(article.byline ? [article.byline] : [])]);
    const body = view.target.querySelector<HTMLElement>("article")!;
    expectLocalized(body, lang, localizedValues(article.blocks ?? article.body));
    expect(view.component.getByAltText(article.title[lang])).toBeInTheDocument();
    expect(document.title).toBe(article.title[lang] + " · Mitoderm");
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", article.excerpt[lang]);
    for (const other of articleData.articles.filter((a) => a.id !== article.id).slice(0, 3)) {
      expect(view.component.getByAltText(other.title[lang])).toBeInTheDocument();
      const card = view.target.querySelector<HTMLElement>('a[href="/journal/' + other.id + '"]')!;
      expectLocalized(card, lang, [other.title]);
    }
  });
});

// Some editorial categories currently always have a kicker. Supply data without
// one to exercise each category fallback; components and translations stay real.
it.each(["science", "protocols", "business", "longevity"] as const)("ArticleDetail: category fallback %s", async (category) => {
  vi.spyOn(articleData, "getArticle").mockReturnValue({ ...articleData.articles[0], kicker: undefined, category });
  const view = renderWithLanguage(<ArticleDetail />, { route: "/journal/test-category", path: "/journal/:id" });
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, [("journal.cat." + category) as DictKey]);
  });
});
