import { expect, it } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { applyVersionConfig } from "@app/versioning/versions";
import configuredVersions from "@app/versioning/component-versions.json";
import { Page, PAGE_ID, getVersions } from "../index";
import sections from "./Page/components-list.json";

it("starts with an empty list and renders through the public v1 wrapper", () => {
  // В приложении эту запись добавляет шаг создания копии, а не сама страница.
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<Page />);
  expect(sections).toEqual([]);
  expect(getVersions()).toEqual(["v1"]);
  expect(view.target).toBeEmptyDOMElement();
  expect(document.title).toBe("Mitoderm — Where Science Meets Beauty");
});
