import { expect, it } from "vitest";
import { getControlTop } from "./controlPosition";

it("centres controls in a fully visible component", () => {
  expect(getControlTop(100, 300, 800, 80)).toBe(150);
});
it("follows the visible area of a tall scrolled component", () => {
  expect(getControlTop(-600, 2000, 800, 80)).toBe(1000);
  expect(getControlTop(-1000, 2000, 800, 80)).toBe(1400);
});
it("keeps panel padding and height inside the viewport near a boundary", () => {
  expect(getControlTop(-300, 350, 800, 80)).toBe(310);
  expect(getControlTop(780, 300, 800, 80)).toBe(40);
});
it("hides controls when the selected component is outside the viewport", () => {
  expect(getControlTop(-400, 300, 800, 80)).toBeNull();
  expect(getControlTop(900, 300, 800, 80)).toBeNull();
});

it("contains a panel taller than the component at the component centre", () => {
  expect(getControlTop(100, 40, 800, 80)).toBe(20);
});
