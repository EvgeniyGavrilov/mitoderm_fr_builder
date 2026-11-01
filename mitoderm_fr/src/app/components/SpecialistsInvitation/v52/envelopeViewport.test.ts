import * as THREE from "three";
import { expect, it } from "vitest";
import { CAMERA_RETREAT_DISTANCE } from "./envelopeMotion";
import { frameStageCamera, restoreArtworkFrame } from "./envelopeViewport";
import { createStageLighting } from "./envelopeLighting";

it.each([320, 390, 768, 1024, 1440])("extends the floor to the section's lower edge at %spx while preserving the stage framing", (width) => {
  const stageHeight = Math.min(700, Math.max(540, width * 0.52));
  const margin = width <= 480 ? 16 : 20;
  const stageWidth = Math.min(1100, width - margin * 2);
  const top = width <= 480 ? 60 : 80;
  const viewport = { left: 0, top: 0, width, height: top + stageHeight + 70 };
  const stage = { left: (width - stageWidth) / 2, top, width: stageWidth, height: stageHeight };
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 0.25, stageWidth / stageHeight < 0.8 ? 14 : 10.5);
  camera.lookAt(0, 0.15, 0);
  frameStageCamera(camera, viewport, stage);
  camera.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const { floor } = createStageLighting(new THREE.Scene(), new THREE.Group(), new THREE.Mesh());
  floor.updateMatrixWorld(true);
  const restZ = camera.position.z;
  for (const retreat of [0, CAMERA_RETREAT_DISTANCE]) {
    camera.position.z = restZ + retreat; camera.updateMatrixWorld(true);
    for (const x of [-0.99, 0, 0.99]) {
      ray.setFromCamera(new THREE.Vector2(x, -0.999), camera);
      expect(ray.intersectObject(floor).length).toBeGreaterThan(0);
    }
  }
  camera.position.z = restZ; camera.updateMatrixWorld(true);
  const projected = new THREE.Vector3(0, 0.15, 0).project(camera);
  expect((projected.x + 1) * width / 2).toBeCloseTo(stage.left + stage.width / 2);
  expect((1 - projected.y) * viewport.height / 2).toBeCloseTo(stage.top + stage.height / 2);
});

it.each([320, 390, 768, 1024, 1440])("preserves the original scene projection after the DOM stage grows at %spx", width => {
  const viewport = { left: 10, top: 30, width, height: 900 };
  const mobile = width <= 480;
  const topPadding = mobile ? 44 : 64, bottomPadding = mobile ? 30 : 40;
  const old = { left: 30, top: 30 + topPadding + 16, width: Math.min(1100, width - 40), height: 900 - topPadding - bottomPadding - 16 - 14 };
  const full = { ...old, top: 30, height: 900 };
  const restored = restoreArtworkFrame(viewport, full, 16, 14, mobile);
  expect(restored).toEqual(old);
  const project = (stage: typeof old) => {
    const camera = new THREE.PerspectiveCamera(36, 1, .1, 60);
    frameStageCamera(camera, viewport, stage);
    camera.position.set(0, .25, camera.aspect < .8 ? 14 : 10.5); camera.lookAt(0,.15,0);camera.updateMatrixWorld(true);
    return [new THREE.Vector3(-2.25,1.4,0),new THREE.Vector3(2.25,-1.4,0),new THREE.Vector3(-2.43,-2.65,.35),new THREE.Vector3(2.43,-2.65,.35)].map(point=>point.project(camera).toArray());
  };
  expect(project(restored)).toEqual(project(old));
});
