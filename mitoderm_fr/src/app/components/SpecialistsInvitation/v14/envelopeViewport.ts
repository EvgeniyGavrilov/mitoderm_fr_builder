import type { PerspectiveCamera } from "three";
type Viewport = { left: number; top: number; width: number; height: number };

/** Expand the canvas to the section edges without moving or resizing the artwork. */
export function frameStageCamera(camera: PerspectiveCamera, viewport: Viewport, stage: Viewport) {
  camera.setViewOffset(
    stage.width, stage.height,
    viewport.left - stage.left, viewport.top - stage.top,
    viewport.width, viewport.height,
  );
}
