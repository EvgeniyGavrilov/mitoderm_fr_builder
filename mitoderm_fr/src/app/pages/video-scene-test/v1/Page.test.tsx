import { act } from "@testing-library/react";
import { registerSceneReadiness } from "@app/scene-animation/sceneReadiness";
import { expect, it } from "vitest";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { applyVersionConfig } from "@app/versioning/versions";
import configuredVersions from "@app/versioning/component-versions.json";
import { Page, PAGE_ID, getVersions } from "../index";
import sections from "./components-list.json";
import scene from "@components/TestAnimationComponent/v1/scene.json";
import { readSceneDefinition } from "@app/scene-animation/sceneDocument";
import { resolvePageTarget } from "@app/scene-animation/anchors/targets";
import { videoSegments } from "@app/scene-animation/video/model";

it("resolves configured sections in page order and plays the last one through the full video", () => {
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<div id="root"><Page /></div>);
  const textBlocks = [...view.target.querySelectorAll('.component-cef287-placeholder')];
  const video = readSceneDefinition(scene).video!;
  expect(textBlocks).toHaveLength(sections.filter(block => block.componentId === 'component_cef287e1dd2a940ba093996c14893a2e').length);
  const indices = video.anchors.map(anchor => textBlocks.indexOf(resolvePageTarget(anchor.selector)));
  expect(indices.every(index => index >= 0)).toBe(true);
  expect(new Set(indices).size).toBe(indices.length);
  expect(indices).toEqual([...indices].sort((a, b) => a - b));
  const buttons = view.target.querySelectorAll('[data-anchor-id]');
  const menuItems = sections[0].props.items!;
  expect(buttons).toHaveLength(menuItems.length);
  expect(menuItems.map(item => item.selector)).toEqual(video.anchors.map(anchor => anchor.selector));
  menuItems.forEach((item, index) => expect(buttons[index]).toHaveTextContent(item.name));
  for (const anchor of video.anchors) expect(document.querySelector(anchor.navigation!.selector)).toHaveAttribute('data-anchor-id', anchor.id);
  expect(video.end).toBe(video.duration);

  expect(video.anchors.at(-1)!.time).toBeLessThan(video.end);
  expect(videoSegments(video).at(-1)).toMatchObject({ anchor: video.anchors.at(-1), end: { time: video.end } });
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

it("passes scene readiness to menu buttons and revokes it when the scene disappears", () => {
  applyVersionConfig({ ...configuredVersions, [PAGE_ID]: "v1" });
  const view = renderWithLanguage(<Page />);
  const button = view.target.querySelector<HTMLButtonElement>('[data-anchor-id]')!;
  expect(button).toBeDisabled();
  const scene = registerSceneReadiness(sections[0].sceneReadiness!);
  try {
    act(() => scene.setReady(true)); expect(button).toBeEnabled();
    act(() => scene.setReady(false)); expect(button).toBeDisabled();
    act(() => scene.setReady(true)); expect(button).toBeEnabled();
    act(() => scene.dispose()); expect(button).toBeDisabled();
  } finally { scene.dispose(); }
});
