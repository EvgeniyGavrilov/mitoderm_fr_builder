import { expect, it } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { applyVersionConfig } from "@app/versioning/versions";
import configuredVersions from "@app/versioning/component-versions.json";
import { Page, PAGE_ID, getVersions } from "../index";
import sections from "./components-list.json";
import scene from "@components/TestAnimationComponent/v1/scene.json";
import { readSceneDefinition } from "@app/scene-animation/sceneDocument";
import { resolvePageTarget } from "@app/scene-animation/anchors/targets";

it("assigns every text block to its own video anchor in page order", () => {
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<div id="root"><Page /></div>);
  const textBlocks = [...view.target.querySelectorAll('.component-cef287-placeholder')];
  const video = readSceneDefinition(scene).video!;
  expect(textBlocks).toHaveLength(4);
  expect(video.anchors.map(anchor => resolvePageTarget(anchor.selector))).toEqual(textBlocks);
  expect(video.anchors.map(anchor => anchor.time)).toEqual([0, 10.933219, 12.4, 13.866438]);
});

it("renders ordinary component composition through the public v1 wrapper", () => {
  // В приложении эту запись добавляет шаг создания копии, а не сама страница.
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<Page />);
  expect(sections.length).toBeGreaterThan(0);
  expect(getVersions()).toEqual(["v1"]);
  expect(view.target).not.toBeEmptyDOMElement();
  expect(view.target.querySelector(".video-test-story")).toBeNull();
  expect(document.title).toBe("Mitoderm — Where Science Meets Beauty");
});

it("includes a version context bound to the template identity",async()=>{
 const {default:context}=await import("./agent-context.json");
 expect(context).toMatchObject({kind:"page",entityId:PAGE_ID,version:"v1",entityPath:`${PAGE_ID}/v1`,prompts:[]});
 expect(context.guidelinePath).toBe("src/app/pages/GUIDELINES.md");
});
