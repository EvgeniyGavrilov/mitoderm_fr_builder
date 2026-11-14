import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Component } from "./Component";

afterEach(cleanup);

// Replace this placeholder assertion with behavior tests when adding content.
it("renders an empty section", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toBeEmptyDOMElement();
});

it("sets the section height to the viewport height", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toHaveClass("h-screen");
});
