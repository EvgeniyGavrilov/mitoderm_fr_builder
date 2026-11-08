import { Group } from "three";
import { expect, it, vi } from "vitest";
import { createPointerTilt } from "./pointerTilt";

function setup() {
  const element = document.createElement("section");
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({ left: 100, top: 50, width: 400, height: 300 } as DOMRect);
  const envelope = new Group();
  const preference = { matches: false };
  const tilt = createPointerTilt(element, envelope, preference);
  const move = (x: number, y: number, pointerType = "mouse") => {
    const event = new MouseEvent("pointermove", { clientX: x, clientY: y });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    element.dispatchEvent(event);
  };
  return { element, envelope, preference, tilt, move };
}

it("smoothly faces the cursor with bounded pitch and yaw, returning to centre on leave", () => {
  const { element, envelope, tilt, move } = setup();
  move(500, 50); tilt.update(1 / 60, true);
  expect(envelope.rotation.y).toBeGreaterThan(0);
  expect(envelope.rotation.x).toBeLessThan(0);
  expect(envelope.rotation.y).toBeLessThan(0.14);
  for (let i = 0; i < 60; i++) tilt.update(1 / 60, true);
  expect(envelope.rotation.y).toBeLessThanOrEqual(0.14);
  expect(Math.abs(envelope.rotation.x)).toBeLessThanOrEqual(0.09);
  move(100, 350);
  for (let i = 0; i < 60; i++) tilt.update(1 / 60, true);
  expect(envelope.rotation.y).toBeLessThan(0);
  expect(envelope.rotation.x).toBeGreaterThan(0);
  element.dispatchEvent(new Event("pointerleave"));
  for (let i = 0; i < 90; i++) tilt.update(1 / 60, true);
  expect(envelope.rotation.y).toBeCloseTo(0, 4);
  tilt.dispose();
});

it("ignores touch and reduced motion, settles for opening and removes listeners", () => {
  const { envelope, preference, tilt, move } = setup();
  move(500, 50, "touch"); tilt.update(1, true);
  expect(envelope.rotation.y).toBe(0);
  move(500, 50); tilt.update(1, true);
  expect(envelope.rotation.y).toBeGreaterThan(0);
  tilt.update(1, false);
  expect(envelope.rotation.y).toBeCloseTo(0, 3);
  preference.matches = true;
  move(500, 50); tilt.update(1, true);
  expect(envelope.rotation.y).toBe(0);
  tilt.dispose(); preference.matches = false;
  move(100, 350); tilt.update(1, true);
  expect(envelope.rotation.y).toBe(0);
});

it('ignores pointer movement over an active scene manipulator', () => {
  const { element, envelope, tilt } = setup();
  const canvas = document.createElement('canvas'); canvas.dataset.sceneManipulation = 'true'; element.appendChild(canvas);
  const event = new MouseEvent('pointermove', { clientX: 500, clientY: 50, bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' }); canvas.dispatchEvent(event); tilt.update(1, true);
  expect(envelope.rotation.x).toBe(0); expect(envelope.rotation.y).toBe(0); tilt.dispose();
});
