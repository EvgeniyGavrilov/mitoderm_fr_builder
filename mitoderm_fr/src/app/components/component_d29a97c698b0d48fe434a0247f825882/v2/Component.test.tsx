import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import { translationKeys } from "@test/translationKeys";
import source from "./Component.tsx?raw";
const { dispose, mount } = vi.hoisted(() => { const dispose=vi.fn();return {dispose,mount:vi.fn(()=>dispose)}; });
vi.mock("./scene",()=>({mountScene:mount}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it("keeps content editable in all languages and provides real product/contact links",async()=>{
 const view=renderWithLanguage(<Component />);
 const checks=translationChecks("component_d29a97c698b0d48fe434a0247f825882",source);
 await languageCycle(view,(lang)=>{
   checks.text(view.target,lang,translationKeys(source));
   expect(view.component.getByRole("heading",{level:2})).toHaveTextContent("EXOCELL MASK");
   expect(view.target.querySelector("section")).toHaveAttribute("dir",lang==="he"?"rtl":"ltr");
 });
 expect(view.target.querySelector('a[href="/product/exocell-mask"]')).toBeVisible();
 expect(view.target.querySelector('a[href="#contact"]')).toBeVisible();
 expect(view.target.querySelector('.exocell-d29-v2__scene')).toHaveAttribute("aria-hidden","true");
});
it("releases the scene on unmount",async()=>{
 const view=renderWithLanguage(<Component />);
 await vi.waitFor(()=>expect(mount).toHaveBeenCalled());
 view.unmount(); expect(dispose).toHaveBeenCalledOnce();
});
