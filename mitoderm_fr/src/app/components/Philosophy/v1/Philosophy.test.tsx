import { it } from "vitest";
import { Philosophy } from "./Philosophy";
import source from "./Philosophy.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Philosophy", source);

it("Philosophy: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Philosophy />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["philo.kicker","philo.quote","philo.stat.products","philo.stat.grade","philo.stat.ecosystem"]);
  });
});
