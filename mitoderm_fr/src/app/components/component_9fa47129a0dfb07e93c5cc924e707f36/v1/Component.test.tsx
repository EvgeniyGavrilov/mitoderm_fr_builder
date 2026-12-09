import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Component } from "./Component";

afterEach(cleanup);

// Replace this placeholder assertion with behavior tests when adding content.
it("renders an empty section", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toBeEmptyDOMElement();
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});
