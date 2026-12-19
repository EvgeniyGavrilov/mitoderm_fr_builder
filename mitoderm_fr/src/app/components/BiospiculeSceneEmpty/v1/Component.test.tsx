import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Component } from "./Component";

afterEach(cleanup);

// Replace this placeholder assertion with behavior tests when adding content.
it("renders an empty section", () => {
  const view = render(<Component id="empty-block" />);
  const section = view.container.querySelector("section")!;
  expect(section).toBeEmptyDOMElement();
  expect(section).toHaveAttribute("id", "empty-block");
  expect(section).toHaveClass("h-screen");
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});
