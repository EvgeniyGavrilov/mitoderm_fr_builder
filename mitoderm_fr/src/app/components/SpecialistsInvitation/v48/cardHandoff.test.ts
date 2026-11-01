import * as THREE from "three";
import { expect, it } from "vitest";
import { updateCardHandoff } from "./cardHandoff";
it("replaces the 3D card with the live form when movement completes", () => {
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  updateCardHandoff(card, false, 0, false); expect(card.visible).toBe(false);
  for (const progress of [0, .7, .99, .99999]) {
    updateCardHandoff(card, true, progress, false); expect(card.visible).toBe(true);
  }
  for (const progress of [1, 1, 1]) {
    updateCardHandoff(card, true, progress, true); expect(card.visible).toBe(false);
  }
});

it("keeps the final WebGL frame until React has actually revealed the form", () => {
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  for (let delayedFrame = 0; delayedFrame < 5; delayedFrame++) {
    updateCardHandoff(card, true, 1, false);
    expect(card.visible).toBe(true);
  }
  updateCardHandoff(card, true, 1, true);
  expect(card.visible).toBe(false);
});
