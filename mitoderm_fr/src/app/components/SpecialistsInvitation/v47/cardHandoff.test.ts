import * as THREE from "three";
import { expect, it } from "vitest";
import { updateCardHandoff } from "./cardHandoff";
it("keeps the diagnostic 3D card visible after movement", () => {
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  updateCardHandoff(card, false, 0); expect(card.visible).toBe(false);
  for (const progress of [0, .7, .99, .99999]) {
    updateCardHandoff(card, true, progress); expect(card.visible).toBe(true);
  }
  for (const progress of [1, 1, 1]) {
    updateCardHandoff(card, true, progress); expect(card.visible).toBe(true);
  }
});
