import * as THREE from "three";
import { expect, it } from "vitest";
import { matchCardToForm } from "./cardAlignment";
import { frameStageCamera } from "./envelopeViewport";

it.each([320, 390, 768, 1024, 1440])("matches all four visible card corners to the measured form at %spx, including taller translations", (width) => {
  for (const height of [410, 510, 620]) {
    const viewport = { left: 12, top: 120, width, height: 900 };
    const stage = { left: 32, top: 190, width: width - 40, height: 700 };
    const formWidth = Math.min(380, stage.width);
    const form = { left: stage.left + (stage.width - formWidth) / 2, top: stage.top + (stage.height - height) / 2, width: formWidth, height };
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0.25, width < 768 ? 14 : 10.5); camera.lookAt(0, 0.15, 0);
    frameStageCamera(camera, viewport, stage); camera.updateMatrixWorld(true);
    const frame = new THREE.Group(); frame.position.set(0, -0.2, 0); frame.rotation.z = -0.02;
    const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025)); frame.add(card);
    matchCardToForm(card, camera, viewport, form, 1); frame.updateMatrixWorld(true);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const point = card.localToWorld(new THREE.Vector3(x * 1.725, y * 2.15, 0.0125)).project(camera);
      expect(viewport.left + (point.x + 1) * width / 2).toBeCloseTo(form.left + (x + 1) * form.width / 2, 5);
      expect(viewport.top + (1 - point.y) * viewport.height / 2).toBeCloseTo(form.top + (1 - y) * form.height / 2, 5);
    }
  }
});
