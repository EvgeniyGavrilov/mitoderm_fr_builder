import { it, expect } from "vitest";
import { Component as PageHeader } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
translationChecks("PageHeader", source);

import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();
function LocalizedHeader() {
  return <PageHeader kicker="journal.kicker" title="journal.title" intro="journal.intro" />;
}
it("PageHeader: updates every translated prop in the same mounted component", async () => {
  const view = renderWithLanguage(<LocalizedHeader />);
  await languageCycle(view, (lang) => {
    expect(view.component.getByRole("heading", { level: 1 })).toHaveTextContent(dictionary["journal.title"][lang]);
    expectLocalized(view.target, lang, [dictionary["journal.kicker"], dictionary["journal.intro"]]);
  });
});
