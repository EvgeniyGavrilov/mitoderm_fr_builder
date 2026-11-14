import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Component } from "./Component";

afterEach(cleanup);

it("provides a static section id", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toHaveAttribute("id", "exocell-mask-spacer");
});

it("renders an empty section", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toBeEmptyDOMElement();
});

it("sets the section height to half the viewport", () => {
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toHaveClass("h-[50vh]");
});
