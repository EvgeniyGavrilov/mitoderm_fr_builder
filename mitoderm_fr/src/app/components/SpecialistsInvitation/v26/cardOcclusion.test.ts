import * as THREE from "three";
import { expect, it } from "vitest";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { updateCardOcclusion } from "./envelopeMotion";

it("draws the card between the lining and every front panel while it is inside the flat pocket", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025), new THREE.MeshStandardMaterial());
  for (const progress of [0, 0.28, 0.35, 0.5, 0.519]) {
    updateCardOcclusion(card, progress, hinge);
    expect(card.renderOrder).toBeGreaterThan(envelope.getObjectByName("lining")!.renderOrder);
    for (const name of ["left", "right", "bottom"]) {
      expect(card.renderOrder).toBeLessThan(envelope.getObjectByName(name)!.renderOrder);
    }
    for (const name of ["flapOutside", "flapInside"]) {
      const flap = envelope.getObjectByName(name) as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshStandardMaterial>;
      if (progress >= 0.28) {
        expect(card.renderOrder).toBeGreaterThan(flap.renderOrder);
        expect(flap.material.depthWrite).toBe(false);
      } else {
        expect(card.renderOrder).toBeLessThan(flap.renderOrder);
        expect(flap.material.depthWrite).toBe(true);
      }
    }
    // The coplanar rear wall must not reject the card, or keep its depth in front.
    expect(card.material.depthTest).toBe(false);
    expect(card.material.depthWrite).toBe(false);
  }
});

it("restores physical occlusion after the card clears the complete envelope", () => {
  const { hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  for (const progress of [0.52, 0.6, 0.74, 0.9, 1]) {
    updateCardOcclusion(card, progress, hinge);
    expect(card.material.depthTest && card.material.depthWrite).toBe(true);
    expect(card.renderOrder).toBeGreaterThan(5);
  }
});
