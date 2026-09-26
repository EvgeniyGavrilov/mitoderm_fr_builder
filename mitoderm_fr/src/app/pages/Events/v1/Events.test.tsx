import { it, expect } from "vitest";
import { Events } from "./Events";
import source from "./Events.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("Events", source);

import { events, pastEvents } from "@data/events";
import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();
it("Events: translates all statuses, registration choices and event data", async () => {
  const view = renderWithLanguage(<Events />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["events.kicker", "events.title", "events.intro", "events.upcoming", "events.past", "events.status.open", "events.status.soldout"]);
    checks.role(view.target, lang, "events.reserve", "button");
    checks.role(view.target, lang, "events.waitlist", "button");
    checks.meta(lang, "events.intro");
    expect(document.title).toBe(dictionary["events.title"][lang] + " · Mitoderm");
    for (const event of events) {
      expectLocalized(view.target, lang, [event.title, event.type, event.date, event.location, event.description]);
      expect(view.component.getByAltText(event.title[lang])).toBeInTheDocument();
    }
    for (const event of pastEvents) expectLocalized(view.target, lang, [event.title, event.date, event.location]);
  });
});
it("Events: translates the registered state after reserving", async () => {
  const view = renderWithLanguage(<Events />);
  const buttonsBefore = view.component.getAllByRole("button", { name: dictionary["events.reserve"].en }).length;
  await view.user.click(view.component.getAllByRole("button", { name: dictionary["events.reserve"].en })[0]);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["events.registered"]);
    expect(view.component.queryAllByRole("button", { name: dictionary["events.reserve"][lang] })).toHaveLength(buttonsBefore - 1);
  });
});
