import { expect, it } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { applyVersionConfig } from "@app/versioning/versions";
import configuredVersions from "@app/versioning/component-versions.json";
import { Page, PAGE_ID, getVersions } from "../index";
import sections from "./components-list.json";

it("starts with an empty list and renders through the public v1 wrapper", () => {
  // В приложении эту запись добавляет шаг создания копии, а не сама страница.
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<Page />);
  expect(sections).toEqual([]);
  expect(getVersions()).toEqual(["v1"]);
  expect(view.target).toHaveTextContent(/^$/);
  expect(view.target.querySelector("section")).not.toBeInTheDocument();
  expect(view.target.querySelector("[data-component-content-zone]")).toHaveStyle({ display: "contents" });
  expect(document.title).toBe("Mitoderm — Where Science Meets Beauty");
});

it("includes a version context bound to the template identity",async()=>{
 const {default:context}=await import("./agent-context.json");
 expect(context).toMatchObject({kind:"page",entityId:PAGE_ID,version:"v1",entityPath:`${PAGE_ID}/v1`,prompts:[]});
 expect(context.guidelinePath).toBe("src/app/pages/GUIDELINES.md");
});
